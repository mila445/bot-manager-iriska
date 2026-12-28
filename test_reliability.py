"""Regression scenarios with synthetic Telegram updates only."""
import json
import os
import sqlite3
import tempfile
import time
from unittest.mock import patch

import guard
import iriska
import plans
from test_iriska4 import Fixture


class Reliability(Fixture):
    def database(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        path = tmp.name + "/test.db"
        db = sqlite3.connect(path)
        self.db.backup(db)
        db.close()
        return path

    def test_membership_and_service_updates_count_once(self):
        self.send("Антирейд 2 30")
        path = self.database()
        pool = iriska.Dispatcher(path,self.api,1)
        def change(i,uid,before="left"):
            return {"update_id":i,"chat_member":{
                "chat":{"id":-1001,"type":"supergroup"},"date":int(time.time()),
                "old_chat_member":{"status":before},
                "new_chat_member":{"status":"member","user":self.user(uid)}}}
        pool.submit([change(1,5),change(2,6,"administrator"),
                     {"update_id":3,"message":self.msg("",new_chat_members=[self.user(5)])},
                     change(4,7)])
        pool.close()
        cards = [m["text"] for m in self.actions() if "Рейд?" in m["text"]]
        self.assertEqual(len(cards),1)
        self.assertIn("30 с · 2",cards[0])
        self.assertNotIn("https://",cards[0])
        self.assertFalse(self.actions("banChatMember"))

    def test_album_and_service(self):
        self.send("Антифлуд 2 20 мут 5")
        for i in range(6):
            self.send("",2,media_group_id="A",photo=[{"file_unique_id":str(i)}])
        self.bot.handle({k:v for k,v in self.msg("",2,new_chat_title="Test").items() if k!="text"})
        self.assertFalse(self.actions("restrictChatMember"))
        self.assertEqual(self.db.execute("SELECT count(*) FROM activity WHERE kind='msg'").fetchone()[0],1)

    def test_caption_in_album(self):
        self.send("Триггер слово | реклама | бан")
        self.send("",2,media_group_id="A")
        self.send("",2,media_group_id="A",caption="реклама")
        self.assertEqual(len(self.actions("forwardMessage")),1)
        self.assertEqual(self.actions("banChatMember"),[dict(chat_id=-1001,user_id=2)])

    def test_embedded_typo_only_review(self):
        self.send("Триггер слово | реклама | мут 5")
        self.send("Это рекалма?",2)
        self.assertFalse(self.actions("restrictChatMember"))
        self.assertIn("опечатка",self.actions()[-1]["text"])

    def test_room_and_log(self):
        self.send("Защита группа -1009")
        self.send("Триггер слово | проверка")
        self.send("проверка",2)
        self.assertIn("reply_parameters",self.actions()[-1])
        self.assertEqual([m["chat_id"] for m in self.actions("forwardMessage")],[-1009])
        self.review("mute",chat=-1009)
        self.assertEqual([m["chat_id"] for m in self.actions("forwardMessage")],[-1009,-1002])
        self.assertEqual(self.actions()[-1]["chat_id"],-1002)
        self.assertEqual(len(self.actions("restrictChatMember")),1)

    def test_unlink_stops_forwarding_and_open_decisions(self):
        self.send("Защита группа -1009")
        self.send("Триггер слово | проверка")
        self.send("проверка",2)
        self.send("Ириска отключить журнал")
        self.send("проверка",4)
        self.review("mute",chat=-1009)
        self.assertEqual(len(self.actions("forwardMessage")),1)
        self.assertFalse(self.actions("restrictChatMember"))

    def test_migrated_room(self):
        self.send("Защита группа -1009")
        self.send("Антиспам 2 20")
        self.send("",chat=-1009,migrate_to_chat_id=-1010,date=1)
        self.send("тест",2)
        self.send("тест",2)
        self.assertEqual(self.actions("forwardMessage")[0]["chat_id"],-1010)

    def test_limited_rp_not_enqueued(self):
        self.send("Антифлуд 4 10")
        pool = iriska.Dispatcher(self.database(),self.api,1)
        try:
            with patch.object(pool,"enqueue") as enqueue:
                pool.submit([{"update_id":i,"message":self.msg("Обнять @alice",2)} for i in range(25)])
                self.assertEqual(enqueue.call_count,1)
        finally:
            pool.close()

    def test_expiry_notice_once(self):
        os.environ["IRISKA_BILLING"]="1"
        plans.start(self.db,-1001,1)
        plans.due(self.bot)
        plans.due(self.bot)
        self.assertEqual(len(self.actions()),1)
        self.assertIn("Подписка",self.actions()[0]["text"])

    def test_stale_receipts_survive_restart(self):
        os.environ["IRISKA_BILLING"]="1"
        plans.start(self.db,-1001,1)
        path = self.database()
        iriska.Dispatcher(path,self.api,1).close()
        db = sqlite3.connect(path)
        self.addCleanup(db.close)
        with db:
            db.execute("INSERT INTO invoices(token,chat,payer,created) VALUES('x',-1001,1,1)")
        data = dict(invoice_payload="x",currency="XTR",total_amount=250,is_recurring=True,
                    subscription_expiration_date=int(time.time())+plans.PERIOD,
                    telegram_payment_charge_id="test")
        for key,expected in [("successful_payment","paid"),("refunded_payment","expired")]:
            with db:
                for i in (1,2):
                    msg = self.msg("",1,1,date=1,**{key:data})
                    db.execute("INSERT INTO inbox VALUES(?,?)",(i,json.dumps(msg)))
            iriska.Dispatcher(path,self.api,1).close()
            self.assertEqual(plans.status(db,-1001)[0],expected)
        self.assertEqual(len(self.actions()),2)

    def test_reminder_failure_isolated(self):
        os.environ["IRISKA_BILLING"]="1"
        self.db.execute("INSERT INTO links VALUES(-1003,-1004,1)")
        plans.start(self.db,-1001,1)
        plans.start(self.db,-1003,2)
        with patch.object(self.bot,"send",side_effect=[iriska.Failure("sendMessage"),1]):
            with self.assertLogs(level="WARNING"):
                plans.due(self.bot)
        self.assertEqual(self.db.execute("SELECT chat FROM expiry_notice").fetchall(),[(-1003,)])

    def test_review_language_and_reply_context(self):
        self.send("Мова українська")
        self.send("Антиспам 2 30 бан")
        self.send("повтор",2)
        self.send("повтор",2,reply_to_message=self.msg("повідомлення",4))
        self.assertFalse(self.actions("banChatMember"))
        self.assertIn("На перевірку",self.actions()[-1]["text"])

    def deleted(self):
        return sorted([m["message_id"] for m in self.actions("deleteMessage")] +
                      [mid for batch in self.actions("deleteMessages") for mid in batch["message_ids"]])

    def test_spam_cleanup_during_cooldown(self):
        self.send("Антиспам 3 30 мут 5")
        ids = []
        for text in ("abc","abc","other","abc","abc","abc"):
            msg = self.send(text,2)
            if text=="abc":
                ids.append(msg["message_id"])
            self.send("abc",self.mid+20)
        self.assertEqual(self.deleted(),ids)
        self.assertEqual(len(self.actions("restrictChatMember")),1)
        self.assertEqual(len(self.actions("forwardMessage")),1)

    def test_flood_cleanup(self):
        self.send("Антифлуд 3 10 удалить")
        self.send("old",2,date=int(time.time())-20)
        ids = [self.send(str(i),2)["message_id"] for i in range(6)]
        self.assertEqual(self.deleted(),ids)
        self.assertEqual(len(self.actions("forwardMessage")),1)

    def test_trigger_in_sentence(self):
        self.send("Триггер слово | реклама | удалить")
        self.send("Триггер фраза | быстрый доход | мут 5")
        self.send("рекламами",2)
        ids = [self.send("вот реклама!",2)["message_id"] for _ in range(3)]
        ids.append(self.send("Это быстрый доход сейчас",4,reply_to_message=self.msg("а?",2))["message_id"])
        self.assertEqual(self.deleted(),ids)
        self.assertEqual(len(self.actions("restrictChatMember")),1)

    def test_only_review(self):
        self.send("Триггер слово | реклама | удалить")
        self.send("Триггер часть | прибыль | бан")
        for i,text in enumerate(("«реклама»","ваша рекалма","рeклама","прибыльный"),10):
            self.send(text,i)
        self.assertFalse(self.deleted())
        self.assertFalse(self.actions("banChatMember"))
        self.assertEqual(len(self.actions("forwardMessage")),4)

    def test_channel_pipeline(self):
        self.send("Защита каналы бан")
        def api(method,**kw):
            if method=="getChat" and kw["chat_id"]==-1001:
                return {"type":"supergroup","linked_chat_id":-2001}
            return self.api(method,**kw)
        pool = iriska.Dispatcher(self.database(),api,1)
        batch = []
        for i,sid in enumerate((-1001,-2001,-2002,-2003,-2003),1):
            msg = self.msg("объявление",sender_chat={"id":sid,"type":"supergroup" if i==1 else "channel"},
                           is_automatic_forward=i==3)
            if i==4:
                del msg["from"]
            else:
                msg["from"]["is_bot"]=True
            batch.append({"update_id":i,"message":msg})
        pool.submit(batch)
        pool.close()
        self.assertEqual(self.deleted(),[b["message"]["message_id"] for b in batch[-2:]])
        self.assertEqual(self.actions("banChatSenderChat"),[dict(chat_id=-1001,sender_chat_id=-2003)])
        self.assertFalse(self.actions("banChatMember"))

    def test_channel_filter(self):
        self.send("Триггер слово | реклама | удалить")
        sender = {"id":-1010,"type":"channel"}
        self.send("привет",sender_chat=sender)
        hit = self.send("снова реклама",sender_chat=sender)
        self.assertEqual(self.deleted(),[hit["message_id"]])
        self.assertFalse(self.actions("banChatSenderChat"))

    def test_chatty_words(self):
        for text in ("Подписка на газету","Защита от дождя","Триггер этого события",
                     "Стикеры такие классные","Защита группа людей","Защита флуд в чате"):
            self.assertIsNone(iriska.command(text))
            self.send(text)
        self.assertFalse(self.calls)

    def test_shared_throttle(self):
        with patch("iriska.time.time",return_value=100) as clock:
            for text in ("Подписка","Кто я","Кто админ?","Язык","РП","Помощь"):
                self.send(text)
            self.assertEqual(len(self.actions()),1)
            self.send("!Кто я",2)
            self.send("Ириска язык",2)
            self.send("/rp",2)
            self.assertEqual(len(self.actions()),4)
            clock.return_value=160
            self.send("Кто я",2)
            self.assertEqual(len(self.actions()),5)

    def test_large_series_batches(self):
        self.send("Антифлуд 201 60 удалить")
        ids = [self.send(str(i),2)["message_id"] for i in range(201)]
        self.assertEqual(self.deleted(),ids)
        self.assertTrue(all(len(m["message_ids"])<=100 for m in self.actions("deleteMessages")))

    def test_channel_review_cannot_target_newly_linked_channel(self):
        self.send("Триггер слово | акция | проверка")
        self.send("акция",sender_chat={"type":"channel","id":-3000})
        def linked(method,**args):
            if method=="getChat" and args["chat_id"]==-1001:
                return {"type":"supergroup","linked_chat_id":-3000}
            return self.api(method,**args)
        self.bot.transport=linked
        self.review("delete",uid=1)
        self.assertFalse(self.deleted())
