import http.client
import io
import json
import os
import sqlite3
import tempfile
import time
import unittest
import urllib.error
from unittest.mock import patch

import iriska
import roleplay
from test_roleplay import Features as _Fixture


class Fixes(unittest.TestCase):
    setUp = _Fixture.setUp
    api = _Fixture.api
    run_text = _Fixture.run_text

    def methods(self):
        return [method for method, _ in self.calls]

    def test_units(self):
        for units, scale in [
            ("н нед. неделя неделю недели недель тиждень тижні тижнів тиж.", 604800),
            ("мес. месяц месяца месяцев міс місяць місяці місяців", 2592000),
            ("хв. хвилину хвилина хвилини хвилин", 60),
            ("година годину години годин", 3600),
            ("день дні днів доба добу доби діб", 86400),
        ]:
            for unit in units.split():
                for gap in ["", " "]:
                    self.assertEqual(iriska.parse(f"Мут 3{gap}{unit} флуд"), ("мут", 3*scale, "флуд"))
        self.assertEqual(iriska.parse("Мут 24 флуд"), ("мут", 1440, "флуд"))
        with self.assertRaises(ValueError):
            iriska.parse("Мут 13 месяцев")

    def test_year(self):
        self.run_text("Мут 2 1 год")
        self.assertIn("Уточните", self.calls[-1][1]["text"])
        self.assertNotIn("restrictChatMember", self.methods())

    def status(self, status, present, text):
        self.calls.clear()
        def api(method, **p):
            result = self.api(method, **p)
            if p.get("user_id") == 2:
                result.update(status=status, is_member=present)
            return result
        self.bot.transport = api
        self.run_text(text, message_id=self.mid)
        self.mid += 1

    def test_status_matrix(self):
        self.mid = 100
        for status, present in [("member",True), ("restricted",True), ("restricted",False),
                                ("left",False), ("administrator",True), ("creator",True), ("kicked",False)]:
            for text, method in [("Бан 2 спам","banChatMember"), ("Кик 2","unbanChatMember"),
                                 ("Мут 2 30","restrictChatMember")]:
                with self.subTest(text=text, status=status, present=present):
                    self.status(status, present, text)
                    ok = status in ("member","restricted","left") if text.startswith("Бан") else (
                        status == "member" or (status == "restricted" and present))
                    self.assertEqual(method in self.methods(), ok)

    def test_note(self):
        for note in ["example.org", "смотри t.me/bot", "@user", "https://host", "пример.рф",
                     "пиши\nтут @test", "t\u200b.me/link", "tg://user?id=123", "www．site．ua"]:
            self.db.execute("DELETE FROM throttle")
            self.calls.clear()
            self.run_text("Обнять @alice\n"+note)
            self.assertEqual(self.methods(), ["sendMessage"])
            self.assertNotIn("💬", self.calls[0][1]["text"])

    def test_silence(self):
        self.run_text("Обнять")
        key = next(k for k, (adult, _) in roleplay.ACTIONS.items() if adult)
        self.run_text(key+" @alice")
        self.assertFalse(self.calls)

    def test_cooldown(self):
        with patch("iriska.time.time", return_value=100) as clock:
            for text in ("Помощь", "Настройки", "Админы", "!Помощь", "/помощь", "Ириска помощь"):
                self.run_text(text)
            self.assertEqual(self.methods(), ["sendMessage"]*4)
            clock.return_value = 160
            self.run_text("Настройки")
            self.assertIn("reply_markup", self.calls[-1][1])

    def test_start(self):
        self.run_text("/start", chat={"id":1,"type":"private"})
        self.assertIn("Ириска номер", self.calls[-1][1]["text"])

    def test_topic(self):
        with patch.dict(os.environ, IRISKA_USERNAME="IriskaBot"):
            self.run_text("/help@AnotherBot")
            self.assertFalse(self.calls)
            self.run_text("/help@iriskabot", message_thread_id=42)
            self.run_text("!Настройки", message_thread_id=42)
            self.run_text("Мут 2 24", message_thread_id=42)
        self.assertEqual([p["message_thread_id"] for m,p in self.calls if m=="sendMessage"], [42]*3)

    def ask_ban(self):
        self.run_text("Бан 2 тебе за такие шутки надо")
        self.assertNotIn("banChatMember", self.methods())
        buttons = self.calls[-1][1]["reply_markup"]["inline_keyboard"][0]
        self.assertEqual([b["text"] for b in buttons], ["Забанить","Отмена"])
        return [b["callback_data"] for b in buttons]

    def click(self, op, actor=1):
        self.bot.handle({**self.msg, "operation":op, "query_id":"x", "message_id":90,
                         "from":{"id":actor,"is_bot":False}})

    def test_ban_confirm(self):
        yes, no = self.ask_ban()
        self.click(yes, 3)
        self.assertNotIn("banChatMember", self.methods())
        self.click(yes)
        self.click(yes)
        self.assertEqual(self.methods().count("banChatMember"), 1)

    def test_cancel(self):
        yes, no = self.ask_ban()
        self.click(no)
        self.click(yes)
        self.assertNotIn("banChatMember", self.methods())

    def test_expired(self):
        yes, _ = self.ask_ban()
        with patch("iriska.time.time", return_value=time.time()+61):
            self.click(yes)
        self.assertNotIn("banChatMember", self.methods())

    def test_direct(self):
        for i, text in enumerate(["!Бан 2 один два три четыре", "/ban 2 один два три четыре",
                                  "Ириска бан 2 один два три четыре", "Бан 2 один два три"]):
            self.run_text(text, message_id=i+1)
        self.assertEqual(self.methods().count("banChatMember"), 4)

    def test_network(self):
        with patch("iriska.request", side_effect=http.client.IncompleteRead(b"")):
            with self.assertRaises(iriska.Failure):
                iriska.telegram("getUpdates")

    def test_token(self):
        secret = "fictional-secret"
        error = urllib.error.HTTPError("mock",403,"",{},io.BytesIO(
            json.dumps({"description":"forbidden "+secret}).encode()))
        with patch.dict(os.environ, BOT_TOKEN=secret), patch("iriska.request",side_effect=error), \
                self.assertLogs("iriska") as logs, self.assertRaises(iriska.Failure):
            iriska.telegram("sendMessage")
        self.assertIn("403 forbidden", logs.output[0])
        self.assertNotIn(secret, logs.output[0])

    def test_upgrade(self):
        self.db.execute("INSERT INTO warnings VALUES(1,-1,2,'пример')")
        self.bot.handle({"chat":{"id":-1}, "migrate_to_chat_id":-1001})
        self.bot.handle({"chat":{"id":-2}, "migrate_to_chat_id":-1002})
        self.assertEqual(self.db.execute("SELECT * FROM links").fetchone(), (-1001,-1002,1))
        self.assertEqual(self.db.execute("SELECT chat FROM warnings").fetchone(), (-1001,))

    def pool(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = tmp.name+"/bot.db"
        return iriska.Dispatcher(self.path, self.api, 1)

    def update(self, uid, text, actor=1, **kw):
        return {"update_id":uid, "message":{**self.msg, "text":text, "message_id":uid,
                "from":{"id":actor,"is_bot":False,"first_name":"test"}, **kw}}

    def test_priority(self):
        pool = self.pool()
        pool.db.execute("INSERT INTO links VALUES(-1,-2,1)")
        pool.submit([self.update(1,"Обнять @alice"), self.update(2,"Мут 2 30")])
        pool.close()
        self.assertLess(self.methods().index("restrictChatMember"), self.methods().index("sendMessage"))
        self.assertIn("@alice", self.calls[-1][1]["text"])

    def test_limits_before_queue(self):
        pool = self.pool()
        with patch.object(pool, "enqueue") as enqueue, patch("iriska.time.time",return_value=100) as clock:
            pool.submit([self.update(i,"Обнять @alice") for i in range(1,50)])
            self.assertEqual(enqueue.call_count, 1)
            clock.return_value = 110
            pool.submit([self.update(51,"Обнять @alice")])
            self.assertEqual(enqueue.call_count, 2)
            pool.submit([self.update(i,"Обнять @alice",i) for i in range(52,80)])
            self.assertEqual(enqueue.call_count, 10)
            self.assertEqual(pool.db.execute("SELECT count(*) FROM inbox").fetchone()[0],10)
            clock.return_value = 170
            pool.submit([self.update(81,"Обнять @alice")])
            self.assertEqual(enqueue.call_count,11)
        pool.close()

    def test_failure_isolation(self):
        pool = self.pool()
        original = iriska.Bot.handle
        errors = []
        def handle(bot,msg,**kw):
            if msg["chat"]["id"] == -1:
                errors.append(1)
                raise RuntimeError("test")
            return original(bot,msg,**kw)
        bad = self.update(1, "!помощь")
        with patch.object(iriska.Bot,"handle",handle), self.assertLogs("iriska"):
            pool.submit([bad,self.update(2,"!помощь",chat={"id":-3,"type":"group"})])
            pool.close()
            again = iriska.Dispatcher(self.path,self.api,1)
            again.submit([bad])
            self.assertEqual(again.db.execute("SELECT attempts FROM failures").fetchone(),(2,))
            again.close()
        self.assertEqual(len(errors),2)
        self.assertEqual(self.methods(),["sendMessage"])

    def test_stale_and_old_schema(self):
        pool = self.pool()
        old = self.update(1,"Бан 2 спам",date=int(time.time())-301)
        pool.submit([old])
        pool.close()
        self.assertFalse(self.calls)
        db = sqlite3.connect(self.path)
        with db:
            for table in ("failures","confirmations","throttle"):
                db.execute("DROP TABLE "+table)
            db.execute("INSERT INTO inbox VALUES(2,?)",(json.dumps(old["message"]),))
            db.execute("INSERT INTO links VALUES(-1,-2,1)")
            db.execute("INSERT INTO warnings VALUES(1,-1,2,'пример')")
        iriska.Dispatcher(self.path,self.api,1).close()
        self.assertFalse(self.calls)
        for table, count in (("inbox",0),("links",1),("warnings",1)):
            self.assertEqual(db.execute("SELECT count(*) FROM "+table).fetchone(), (count,))
        db.close()


    def test_callback_transport(self):
        pool = self.pool()
        pool.db.execute("INSERT INTO links VALUES(-1,-2,1)")
        source = dict(self.msg, message_id=90, date=int(time.time()))
        reply = {"chat":source["chat"], "message_id":5, "from":{"id":2,"is_bot":False,"first_name":"test"}}
        pool.submit([self.update(8,"Бан тебе за такие шутки надо",reply_to_message=reply)])
        pool.close()
        data = self.calls[-1][1]["reply_markup"]["inline_keyboard"][0][0]["callback_data"]
        again = iriska.Dispatcher(self.path,self.api,1)
        again.submit([{"update_id":9,"callback_query":{"data":data,"message":source,
                       "id":"cb","from":source["from"]}}])
        again.close()
        self.assertEqual(self.methods().count("banChatMember"),1)

    def test_migration_before_new_chat(self):
        pool = self.pool()
        pool.db.execute("INSERT INTO links VALUES(-1,-2,1)")
        pool.submit([self.update(1,"",migrate_to_chat_id=-1001),
                     self.update(2,"Мут 2 30",chat={"id":-1001,"type":"supergroup"})])
        pool.close()
        self.assertIn("restrictChatMember",self.methods())

    def test_normal_punctuation(self):
        self.run_text("Обнять @alice\nПривет. Как дела?")
        self.assertIn("Привет. Как дела?", self.calls[-1][1]["text"])

    def test_rights_revoked(self):
        yes, _ = self.ask_ban()
        self.bot.member = lambda chat, uid: {"status":"member"}
        self.click(yes)
        self.assertNotIn("banChatMember",self.methods())

    def test_expired_while_waiting(self):
        with patch("iriska.time.time", return_value=1000) as clock:
            def delayed(method, **p):
                if method == "forwardMessage":
                    clock.return_value = 1301
                return self.api(method, **p)
            self.bot.transport = delayed
            self.run_text("Бан 2 спам",date=1000)
            self.assertNotIn("banChatMember", self.methods())


del _Fixture
