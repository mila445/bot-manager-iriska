import sqlite3
import unittest
from iriska import Bot, Failure, parse


class TestBot(unittest.TestCase):
    def setUp(self):
        self.calls = []
        self.fail = None
        self.owner = "creator"
        self.db = sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        self.bot = Bot(self.db, self.api)
        chat = {"id": -1001, "type": "supergroup"}
        self.msg = {"chat": chat, "from": {"id": 1, "is_bot": False, "username": "admin"},
                    "message_id": 11, "text": "Ириска журнал -1002",
                    "reply_to_message": {"message_id": 10, "video": {}, "chat": chat,
                                         "from": {"id": 2, "is_bot": False, "first_name": "Иван"}}}
        self.bot.handle(self.msg)
        self.calls.clear()
        self.msg.update(text="Мут 2 часа мат", message_id=12)

    def api(self, method, **p):
        if method == "getChatMember":
            return {"status": self.owner if p["user_id"] == 1 else "member"}
        if method == "getChat":
            return {"type": "supergroup"}
        self.calls.append((method, p))
        if (method, p.get("message_id")) == self.fail:
            raise Failure(method)
        return {"message_id": 20} if method in ("sendMessage", "forwardMessage") else True

    def methods(self):
        return [c[0] for c in self.calls]

    def test_video(self):
        self.bot.handle(self.msg)
        self.assertEqual(self.methods(), ["forwardMessage", "restrictChatMember", "sendMessage",
                                          "forwardMessage"] + ["deleteMessage"] * 3)
        self.assertEqual([p["message_id"] for m,p in self.calls if m == "forwardMessage"], [10, 20])
        self.assertEqual(self.calls[3][1]["chat_id"], -1002)
        for value in ("Иван [2]", "@admin [1]", "мат", "120 мин"):
            self.assertIn(value, self.calls[2][1]["text"])
        self.bot.handle(self.msg)
        self.assertEqual(len(self.calls), 7)

    def test_no_evidence(self):
        self.fail = ("forwardMessage", 10)
        self.bot.handle(self.msg)
        self.assertEqual(self.methods(), ["forwardMessage", "sendMessage"])

    def test_no_report(self):
        self.fail = ("forwardMessage", 20)
        self.bot.handle(self.msg)
        self.assertNotIn("deleteMessage", self.methods())

    def test_no_mute(self):
        self.fail = ("restrictChatMember", None)
        self.bot.handle(self.msg)
        self.assertNotIn("deleteMessage", self.methods())

    def test_ban(self):
        self.msg["text"] = "!Бан спам"
        self.bot.handle(self.msg)
        self.assertEqual(self.methods()[:2], ["forwardMessage", "banChatMember"])

    def test_warn(self):
        self.msg["text"] = "Ириска предупреждение флуд"
        self.bot.handle(self.msg)
        self.assertEqual(self.methods()[:3], ["forwardMessage", "sendMessage", "forwardMessage"])

    def test_denied(self):
        self.owner = "member"
        self.bot.handle(self.msg)
        self.assertFalse(self.calls)

    def test_duration(self):
        self.assertEqual(parse("мут 5м флуд")[1], 300)
        for cmd in ("мут 0 минут флуд", "мут 366 дней флуд", "мут 2xyz", "бан"):
            with self.assertRaises(ValueError):
                parse(cmd)

    def test_short_mute(self):
        for cmd, seconds in [("Мут 24",1440), ("мут 2ч",7200), ("мут 2 часа",7200),
                             ("мут 1д",86400), ("мут 24 флуд",1440)]:
            self.assertEqual(parse(cmd)[1],seconds)
        self.bot.handle(dict(self.msg,text="мут 24"))
        self.assertIn("24 мин",self.calls[2][1]["text"])

    def test_staff(self):
        from iriska import candidate
        self.assertTrue(candidate({"text":"Кто админ?"}))
        original = self.api
        def api(method, **kw):
            if method == "getChatAdministrators":
                return [{"status":"creator","user":{"username":"owner"}},
                        {"status":"administrator","is_anonymous":True,"user":{"username":"hidden"}}]
            return original(method,**kw)
        self.bot.api = api
        self.bot.handle(dict(self.msg,text="Кто админ?"))
        result = self.calls[-1][1]["text"]
        self.assertIn("@owner",result)
        self.assertNotIn("hidden",result)

    def test_language(self):
        for text in ["Язык английский","Помощь","Мут 24","/mute 24"]:
            self.bot.handle(dict(self.msg,text=text))
        self.assertIn("/staff",self.calls[0][1]["text"])
        self.assertIn("/staff",self.calls[1][1]["text"])
        self.assertIn("24 min",self.calls[4][1]["text"])
        self.assertEqual(self.methods().count("restrictChatMember"), 1)
        self.bot.handle(dict(self.msg,text="/lang ru"))
        self.assertNotIn("/",self.calls[-1][1]["text"])
        self.assertIn("Кто админ",self.calls[-1][1]["text"])

    def test_warnings(self):
        for mid, text in enumerate(["варн","варны","снять варн","варны"],20):
            self.bot.handle(dict(self.msg,text=text,message_id=mid))
            if text=="варны":
                self.assertIn("Варны: "+str(int(mid==21)),self.calls[-1][1]["text"])

    def test_reverse(self):
        for mid, (cmd, status, method) in enumerate([
                ("размут","restricted","restrictChatMember"),
                ("Разбан 2","kicked","unbanChatMember")],30):
            self.calls.clear()
            def api(name, **kw):
                if name=="getChatMember" and kw["user_id"]==2:
                    return {"status":status,"can_send_messages":False,"user":self.msg["reply_to_message"]["from"]}
                if name=="getChat":
                    return {"type":"supergroup","permissions":{"can_send_messages":True}}
                return self.api(name,**kw)
            self.bot.api=api
            self.bot.handle(dict(self.msg,text=cmd,message_id=mid))
            self.assertEqual(self.methods(),[method,"sendMessage","sendMessage"])
            self.assertTrue(self.calls[0][1].get("only_if_banned",True))

    def test_kick(self):
        self.bot.handle(dict(self.msg,text="Кик"))
        self.assertEqual(self.calls[1][0],"unbanChatMember")
        self.assertFalse(self.calls[1][1]["only_if_banned"])

    def test_non_commands(self):
        from iriska import candidate
        for text in ["кик?", "всем привет", "кто админ сейчас", "разбан всех"]:
            self.assertFalse(candidate({"text":text}))
