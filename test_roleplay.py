import os
import sqlite3
import tempfile
import unittest
from unittest.mock import patch
from iriska import Bot, Dispatcher, candidate, Failure
from roleplay import ACTIONS, enabled


class Features(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        self.calls = []
        self.bot = Bot(self.db, self.api)
        self.db.execute("INSERT INTO links VALUES(-1,-2,1)")
        self.db.commit()
        self.msg = {"chat":{"id":-1,"type":"supergroup"}, "message_id":8,
                    "from":{"id":1,"is_bot":False,"first_name":"A&B"}}

    def api(self, method, **p):
        self.calls.append((method,p))
        if method == "getChatMember":
            uid = p["user_id"]
            if uid == 99:
                raise Failure("missing")
            return {"user":{"id":uid, "is_bot":False,"first_name":"<Name>"},
                    "status":{1:"creator",3:"administrator",4:"left"}.get(uid,"member")}
        if method == "getChat":
            return {"type":"supergroup"}
        return {"message_id":90}

    def run_text(self, text, **kw):
        self.bot.handle({**self.msg,"text":text,**kw})

    def click(self, op, user=1):
        self.bot.handle({**self.msg,"from":{"id":user,"is_bot":False},"operation":op,"query_id":"q"})

    def ask(self):
        self.click("ask")
        return self.calls[-1][1]["reply_markup"]["inline_keyboard"][0][0]["callback_data"][3:]

    def test_all_names(self):
        for key,(adult,_) in ACTIONS.items():
            self.assertTrue(candidate({"text":key+" @alice"}))
            self.db.execute("DELETE FROM throttle")
            self.calls.clear()
            self.run_text(key+" @alice")
            if adult:
                self.assertFalse(self.calls)
            else:
                self.assertIn("@alice", self.calls[-1][1]["text"])
        self.click(self.ask())
        for key in ACTIONS:
            self.db.execute("DELETE FROM throttle")
            self.calls.clear()
            self.run_text(key+" @alice")
            self.assertIn("@alice",self.calls[-1][1]["text"])

    def test_targets(self):
        reply = {"chat":self.msg["chat"],"from":{"id":2,"first_name":"<Name>"}}
        for text, args in [("Обнять 2",{}),("Обнять",{"reply_to_message":reply})]:
            self.db.execute("DELETE FROM throttle")
            self.calls.clear()
            self.run_text(text+"\n<b>Привет",**args)
            result = self.calls[-1][1]["text"]
            for part in ("A&amp;B","id=2","&lt;Name&gt;","&lt;b&gt;"):
                self.assertIn(part,result)

    def test_invalid(self):
        for uid in (4,99,9999999999999999):
            self.db.execute("DELETE FROM throttle")
            self.calls.clear()
            self.run_text("Обнять "+str(uid))
            self.assertNotIn("tg://",self.calls[-1][1]["text"])

    def test_controls(self):
        self.run_text("Настройки")
        self.assertIn("reply_markup",self.calls[-1][1])
        self.run_text("!Настройки", **{"from":{"id":3,"is_bot":False}})
        self.assertNotIn("reply_markup",self.calls[-1][1])
        op = self.ask()
        self.click(op,3)
        self.assertFalse(enabled(self.bot,-1))
        self.click(op)
        self.assertTrue(enabled(Bot(self.db,self.api),-1))
        self.assertFalse(enabled(self.bot,-3))
        self.click("off",3)
        self.assertTrue(enabled(self.bot,-1))
        self.click("off")
        self.click(op)
        self.assertFalse(enabled(self.bot,-1))

    def test_cancel_expire(self):
        op = self.ask()
        self.click(op.replace("on:", "cancel:"))
        self.click(op)
        self.assertFalse(enabled(self.bot,-1))
        with patch("roleplay.time.time",return_value=100):
            op = self.ask()
        self.click(op)
        self.assertFalse(enabled(self.bot,-1))

    def test_leave(self):
        cmd = "Ириска, уйди с чата"
        with patch.dict(os.environ,IRISKA_OWNER_ID=""):
            self.run_text(cmd)
        with patch.dict(os.environ,IRISKA_OWNER_ID="2"):
            self.run_text(cmd)
            self.msg["from"]["id"] = 2
            self.run_text(cmd,forward_origin={"type":"user"})
            self.run_text(cmd,sender_chat={"id":-1})
            self.run_text(cmd,chat={"id":2,"type":"private"})
            self.run_text(cmd)
        self.assertEqual(self.calls,[("leaveChat",{"chat_id":-1})])

    def test_id_moderation(self):
        for i,(text,method) in enumerate([("Мут 2 24 флуд","restrictChatMember"),
                                          ("Кик 2","unbanChatMember"),("Бан 2 спам","banChatMember"),
                                          ("Варн 2","sendMessage")],20):
            self.calls.clear()
            self.run_text(text,message_id=i)
            self.assertIn(method,[m for m,p in self.calls])
            self.assertEqual([p["message_id"] for m,p in self.calls if m=="deleteMessage"],[i,90])
            self.assertEqual([p["message_id"] for m,p in self.calls if m=="forwardMessage"],[i,90])
        self.run_text("Варны 2")
        self.assertIn("Варны: 1", self.calls[-1][1]["text"])

    def test_no_accidental_action(self):
        for text in ("Мут 24","Мут 99 2ч","Бан 3 спам","Бан 2"):
            self.run_text(text)
        self.assertFalse(any(m in ("restrictChatMember","banChatMember") for m,p in self.calls))

    def test_dispatch(self):
        with tempfile.TemporaryDirectory() as d:
            pool = Dispatcher(d+"/test.db",self.api,workers=1)
            pool.submit([{"update_id":1,"callback_query":{"id":"c","message":dict(self.msg,date=100),
                "from":self.msg["from"],"data":"rp:ask"}},{"update_id":2,"message":dict(self.msg,text="Обнять 2")}])
            pool.close()
            self.assertIn("ответы будут видны",next(p["text"].lower() for m,p in self.calls if m=="sendMessage"))
            self.assertIn("id=2", self.calls[-1][1]["text"])
