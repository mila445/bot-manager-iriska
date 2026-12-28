import os
import sqlite3
import tempfile
import time
import unittest
from unittest.mock import patch

import guard
import iriska
import languages
import plans
import roleplay

class Fixture(unittest.TestCase):
    def setUp(self):
        env = patch.dict(os.environ,IRISKA_OWNER_ID="1",IRISKA_BILLING="0",IRISKA_SUPPORT="@support")
        env.start()
        self.addCleanup(env.stop)
        self.db = sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        self.calls = []
        self.users = {1:"creator",3:"administrator"}
        self.public = False
        self.bot = iriska.Bot(self.db,self.api)
        self.mid = 0
        self.send("Ириска журнал -1002")
        self.calls.clear()

    def api(self,method,**kw):
        self.calls.append((method,kw))
        if method=="getChatMember":
            uid = kw["user_id"]
            return dict(status=self.users.get(uid,"member"),user=self.user(uid),can_restrict_members=True)
        if method=="getChat":
            return dict(type="supergroup",username="public" if self.public else None)
        if method in ("sendMessage","forwardMessage","sendSticker"):
            return {"message_id":len(self.calls)}
        if method=="createInvoiceLink":
            return "https://t.me/$test"
        return True

    def user(self,uid):
        return dict(id=uid,first_name=f"Name{uid}",is_bot=False)

    def msg(self,text="",uid=1,chat=-1001,**extra):
        self.mid += 1
        value = {"chat":{"id":chat,"type":"private" if chat>0 else "supergroup"},
                 "from":self.user(uid),"message_id":self.mid,"text":text,"date":int(time.time())}
        return dict(value,**extra)

    def send(self,*args,**kw):
        msg = self.msg(*args,**kw)
        self.bot.handle(msg)
        return msg

    def actions(self,method="sendMessage"):
        return [kw for name,kw in self.calls if name==method]

    def review(self,op,uid=3,chat=-1002,delta=0):
        token,card = self.db.execute("SELECT token,card FROM reviews ORDER BY rowid DESC").fetchone()
        self.send("",uid,chat,message_id=card+delta,operation=f"review:{token}:{op}",query_id="q")

class Languages(Fixture):
    def test_selection(self):
        self.send("Мова українська")
        self.send("/help")
        self.assertIn("Зняти мут",self.actions()[-1]["text"])
        self.send("Язык русский",2)
        self.assertIn("Кто админ",self.actions()[-1]["text"])
        self.send("Who am I?",2)
        self.assertIn("Name2",self.actions()[-1]["text"])

    def test_uk_english_commands_russian_reply(self):
        self.send("/lang ru")
        for text in ("Заглушити 2 2 години спам","mute 2 2 hours spam","Мут 2 2ч причина"):
            self.send(text)
            self.assertIn("120 мин",self.actions()[-1]["text"])
        self.assertEqual(len(self.actions("restrictChatMember")),3)

    def test_callback_bound_to_user(self):
        self.send("Язык")
        self.send("",2,operation="locale:1:uk",query_id="q")
        self.assertFalse(self.db.execute("SELECT * FROM languages").fetchall())
        self.send("",1,operation="locale:1:uk",query_id="q")
        self.assertEqual(self.db.execute("SELECT * FROM languages").fetchall(),[(1,"uk")])

    def test_command_catalog(self):
        self.assertEqual(len(languages.PUBLIC),len(roleplay.PUBLIC))
        for row in languages.PUBLIC:
            ru,uk,en,*_ = row.split("|")
            for alias in (uk,en):
                self.assertEqual(roleplay.parse_action(ru+" @bob"),roleplay.parse_action(alias+" @bob"))
                self.assertIsNone(iriska.command(alias+" @bob"))

    def test_log_language_independent(self):
        self.send("Мова українська")
        self.send("/unlink")
        self.send("Іриска підключити журнал -1003")
        self.assertEqual(self.db.execute("SELECT dest FROM links").fetchone(),(-1003,))

    def test_different_bot(self):
        with patch.dict(os.environ,IRISKA_USERNAME="mine"):
            self.assertIsNone(iriska.command("/mute@other 2 3h"))
            self.assertTrue(iriska.command("/mute@mine 2 3h"))

class Protection(Fixture):
    def test_threshold_and_expiry(self):
        self.send("Антифлуд 4 1 проверка")
        now = int(time.time())
        for t in [-1,0,0,0]:
            self.send("x",2,date=now+t)
        self.assertFalse(self.actions("forwardMessage"))
        self.send("x",2,date=now)
        self.assertEqual(len(self.actions("forwardMessage")),1)
        self.assertFalse(self.actions("restrictChatMember"))
        for _ in range(12):
            self.send("x",2,date=now)
        self.assertEqual(len(self.actions("forwardMessage")),1)

    def test_independent(self):
        self.send("Антифлуд 2 10 мут 5")
        self.send("ok",2)
        self.send("ok",4)
        self.send("ok",2,-1005)
        self.assertFalse(self.actions("restrictChatMember"))
        self.send("ok",2)
        self.assertEqual(self.actions("restrictChatMember")[0]["user_id"],2)

    def test_raid(self):
        self.send("Захист рейд 3 20")
        self.send("",2,new_chat_members=[self.user(5),self.user(5),self.user(6)])
        self.assertFalse(self.db.execute("SELECT * FROM reviews").fetchone())
        self.send("",2,new_chat_members=[self.user(7)])
        self.assertIn("Рейд",self.actions()[-1]["text"])
        self.review("ban")
        self.assertFalse(self.actions("banChatMember"))

    def test_coordinated(self):
        self.send("/guard raid 3 20")
        for i in (2,4,5):
            self.send("https://example.org",i)
        self.assertIn("аккаунтов",self.actions()[-1]["text"])

    def test_boundary(self):
        self.send("Триггер слово | кот | мут 5")
        self.send("котёнок",2)
        self.assertFalse(self.actions("forwardMessage"))
        self.send("КОТ",2)
        self.assertEqual(len(self.actions("restrictChatMember")),1)

    def test_ambiguous(self):
        self.send("Триггер слово | спам | бан")
        for uid,text,meta in ((2,"«спам»",{}),(4,"cпaм",{}),(5,"спам",{"quote":{"text":"x"}}),
                              (6,"слово спам",{"entities":[{"type":"blockquote"}]}),(7,"спам",{"forward_origin":{"type":"user"}}),
                              (8,"спам",{"entities":[{"type":"code"}]}),(9,"спам",{"has_protected_content":True})):
            self.send(text,uid,**meta)
        self.assertFalse(self.actions("banChatMember"))
        self.assertEqual(self.db.execute("SELECT count(*) FROM reviews WHERE state='open'").fetchone()[0],7)

    def test_duplicate_delivery(self):
        self.send("Guard spam 2 10 warn")
        msg = self.send("Test",2)
        self.bot.handle(msg)
        self.assertFalse(self.db.execute("SELECT * FROM warnings").fetchone())
        self.send(" TEST ",2)
        self.assertEqual(self.db.execute("SELECT count(*) FROM warnings").fetchone()[0],1)

    def test_exemption_and_permissions(self):
        self.send("Защита флуд 2 30 бан",3)
        self.assertEqual(guard.load(self.db,-1001),{})
        self.send("Защита флуд 2 30 бан")
        self.send("Защита исключить 2")
        for _ in range(3):
            for i in (1,2,3):
                self.send("abc",i)
        self.assertFalse(self.actions("banChatMember"))

    def test_sandbox(self):
        self.send("Триггер фраза | быстрые деньги | бан")
        self.send("Защита тест быстрые деньги")
        self.assertIn("ban",self.actions()[-1]["text"])
        self.assertFalse(self.actions("banChatMember"))
        self.send("Защита убрать 1")
        self.assertFalse(guard.load(self.db,-1001).get("rules"))

    def test_review_bound_and_once(self):
        self.send("Триггер слово | стоп")
        self.send("стоп",2)
        self.review("mute",uid=4)
        self.review("mute",chat=-1005)
        self.review("mute",delta=1)
        self.assertFalse(self.actions("restrictChatMember"))
        self.review("mute")
        self.review("mute",uid=1)
        self.assertEqual(len(self.actions("restrictChatMember")),1)

    def test_confirm_ban(self):
        self.send("Триггер слово | стоп")
        self.send("стоп",2)
        self.review("ban")
        self.review("ask")
        self.review("ban",uid=1)
        self.assertFalse(self.actions("banChatMember"))
        self.review("ban")
        self.assertEqual(len(self.actions("banChatMember")),1)

    def test_review_promoted(self):
        self.send("Триггер слово | стоп")
        self.send("стоп",2)
        self.users[2]="administrator"
        self.review("mute")
        self.assertFalse(self.actions("restrictChatMember"))

    def test_private_room(self):
        self.send("Защита группа -1009")
        self.send("Триггер слово | стоп")
        self.send("стоп",2)
        self.assertEqual(self.actions("forwardMessage")[-1]["chat_id"],-1009)
        self.public=True
        self.send("стоп",5)
        self.assertEqual(len(self.actions("forwardMessage")),1)

    def test_queue(self):
        with tempfile.TemporaryDirectory() as tmp:
            pool = iriska.Dispatcher(tmp+"/q.db",self.api,workers=2)
            pool.db.execute("INSERT INTO links VALUES(-1001,-1002,1)")
            pool.db.commit()
            iriska.Bot(pool.db,self.api).handle(self.msg("Guard spam 2 20 review"))
            pool.submit([dict(update_id=i,message=self.msg("",2,caption="same")) for i in (1,2)])
            pool.close()
            self.assertEqual(len(self.actions("forwardMessage")),1)

class Stickers(Fixture):
    def test_global(self):
        self.send("Стикеры обнять",1,1)
        self.send("",1,1,sticker={"file_id":"abc"})
        for chat,verb in ((-1001,"hug"),(-1003,"обійняти")):
            self.send(verb+" @bob",2,chat)
        self.assertEqual([p["chat_id"] for p in self.actions("sendSticker")],[-1001,-1003])
        self.send("",1,1,query_id="q",operation="st:del:6")
        self.assertFalse(self.db.execute("SELECT * FROM stickers").fetchall())

    def test_access(self):
        for uid,chat in ((2,2),(1,-1001)):
            self.send("Стикеры обнять",uid,chat)
            self.send("",uid,chat,sticker={"file_id":"abc"})
        self.assertFalse(self.db.execute("SELECT * FROM stickers").fetchall())

class Pricing(Fixture):
    def setUp(self):
        super().setUp()
        os.environ["IRISKA_BILLING"]="1"
        plans.start(self.db,-1001,time.time()-plans.TRIAL-1)
        self.send("Подписка")
        self.token = self.actions("createInvoiceLink")[0]["payload"]
        self.data = dict(invoice_payload=self.token,total_amount=250,currency="XTR",
            is_recurring=True,is_first_recurring=True,subscription_expiration_date=int(time.time())+plans.PERIOD,
            telegram_payment_charge_id="charge")

    def test_checkout(self):
        for uid,price in [(2,250),(1,10),(1,250),(1,250)]:
            q = dict(self.data,total_amount=price,id="q",**{"from":self.user(uid)})
            plans.checkout(self.db,q,self.api)
        self.assertEqual([x["ok"] for x in self.actions("answerPreCheckoutQuery")],[False,False,True,False])
        self.assertFalse(plans.allowed(self.db,-1001))

    def test_receipts(self):
        self.send("",1,1,successful_payment=dict(self.data,currency="USD"))
        self.send("",2,2,successful_payment=self.data)
        self.assertFalse(plans.allowed(self.db,-1001))
        for _ in range(2):
            self.send("",1,1,successful_payment=self.data,date=1)
        self.assertTrue(plans.allowed(self.db,-1001))
        self.assertEqual(self.db.execute("SELECT count(*) FROM receipts").fetchone()[0],1)
        self.send("/cancelplan -1001",1,1)
        self.assertEqual(len(self.actions("editUserStarSubscription")),1)
        self.send("",1,1,refunded_payment=self.data)
        self.send("",1,1,successful_payment=self.data)
        self.assertFalse(plans.allowed(self.db,-1001))

    def test_trial_and_reminder(self):
        self.send("Ириска отключить журнал")
        self.send("Ириска журнал -1002")
        self.assertEqual(plans.status(self.db,-1001)[0],"expired")
        self.send("Мут 2 1ч флуд")
        self.assertFalse(self.actions("restrictChatMember"))
        self.db.execute("UPDATE access SET trial_end=?",(int(time.time())+21600,))
        plans.due(self.bot)
        plans.due(self.bot)
        self.assertEqual(len([m for m in self.actions() if "⏳" in m["text"]]),1)

    def test_grants(self):
        self.send("Доступ чата -1001 +",2,2)
        self.assertFalse(plans.allowed(self.db,-1001))
        self.send("Доступ чата -1001 +",1,1)
        self.assertTrue(plans.allowed(self.db,-1001))
        self.send("Доступ чата -1001 -",1,1)
        self.assertFalse(plans.allowed(self.db,-1001))

class EdgeCases(Fixture):
    def test_near_word(self):
        self.send("Триггер слово | реклама | бан")
        for uid,text in enumerate(["реклма","рекламма","рекалма","рекламо"],10):
            self.send(text,uid)
        self.assertEqual(len(self.actions("forwardMessage")),4)
        self.assertFalse(self.actions("banChatMember"))

    def test_similar_spam(self):
        self.send("Антиспам 3 20 мут 10")
        for text in ("Быстрый заработок 100!","Быстрый заработок 200","Быстрый заработок 300"):
            self.send(text,2)
        self.assertIn("похожих",self.actions()[-1]["text"])
        self.assertFalse(self.actions("restrictChatMember"))

    def test_expired_sticker(self):
        self.send("Стикеры обнять",1,1)
        self.db.execute("UPDATE sticker_edit SET expires=0")
        self.send("",1,1,sticker={"file_id":"abc"})
        self.assertFalse(self.db.execute("SELECT * FROM stickers").fetchall())

    def test_no_guard_admin_elevation(self):
        self.send("Защита спам 2 10 мут 5")
        self.send("a",2)
        self.users[1]="administrator"
        self.send("a",2)
        self.assertFalse(self.actions("forwardMessage"))
        self.assertFalse(self.actions("restrictChatMember"))

    def test_localized_actions(self):
        self.send("Hug @bob",2)
        self.assertIn("A big hug",self.actions()[-1]["text"])
        self.send("Обійняти @bob",4)
        self.assertIn("Міцно",self.actions()[-1]["text"])
        self.send("Мова українська")
        self.send("/mute 2 2h ok")
        self.assertIn("Учасник",self.actions()[-1]["text"])
        self.send("/unlink")
        self.assertIn("відключено",self.actions()[-1]["text"])

    def test_no_trial_reset(self):
        os.environ["IRISKA_BILLING"]="1"
        start = int(time.time())
        plans.start(self.db,-1001,start)
        plans.start(self.db,-1001,start+3600)
        self.assertEqual(plans.status(self.db,-1001),("trial",start+172800))

    def test_renewal_out_of_order(self):
        self.db.execute("INSERT INTO invoices(token,chat,payer,created) VALUES('t',-1001,1,1)")
        self.db.execute("INSERT INTO access(chat,trial_end) VALUES(-1001,1)")
        now = int(time.time())
        for i in (2,1):
            self.send("",1,1,successful_payment=dict(invoice_payload="t",currency="XTR",total_amount=250,
                telegram_payment_charge_id=str(i),subscription_expiration_date=now+i*plans.PERIOD,
                is_recurring=True,is_first_recurring=i==1))
        self.assertEqual(plans.status(self.db,-1001),("paid",now+2*plans.PERIOD))
        self.assertEqual(self.db.execute("SELECT first_charge FROM invoices").fetchone()[0],"1")

    def test_settings_buttons(self):
        self.send("Защита")
        self.assertIn("inline_keyboard",self.actions()[-1]["reply_markup"])
        for uid in (2,3):
            self.send("",uid,operation="policy:flood:on",query_id="q")
            self.assertFalse(guard.load(self.db,-1001))
        self.send("",1,operation="policy:flood:on",query_id="q")
        self.assertEqual(guard.load(self.db,-1001)["flood"],[4,1,"review"])
        self.send("",1,operation="policy:flood:off",query_id="q")
        self.assertFalse(guard.load(self.db,-1001))
