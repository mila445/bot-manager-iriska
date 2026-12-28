"""Group access. Only an authenticated successful_payment grants paid time."""
import logging
import os
import re
import secrets
import time
from datetime import datetime, timezone

from languages import pick
from stickers import owner

PRICE = 250
PERIOD = 30*86400
TRIAL = 48*3600
SCHEMA = """
CREATE TABLE IF NOT EXISTS access(chat INTEGER PRIMARY KEY,trial_end INTEGER,free INTEGER DEFAULT 0,
 reminded INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS expiry_notice(chat INTEGER PRIMARY KEY, ended INTEGER);
CREATE TABLE IF NOT EXISTS invoices(token TEXT PRIMARY KEY,chat INTEGER,payer INTEGER,created INTEGER,
 pending INTEGER DEFAULT 0, first_charge TEXT,canceled INTEGER DEFAULT 0);
CREATE INDEX IF NOT EXISTS group_invoices ON invoices(chat);
CREATE TABLE IF NOT EXISTS receipts(charge TEXT PRIMARY KEY,token TEXT,expires INTEGER,refunded INTEGER);
CREATE INDEX IF NOT EXISTS invoice_receipts ON receipts(token);
"""

def enabled():
    return os.getenv("IRISKA_BILLING")=="1" and bool(os.getenv("IRISKA_SUPPORT","").strip())

def start(db,chat,now=None):
    if enabled():
        with db:
            db.execute("INSERT OR IGNORE INTO access(chat,trial_end) VALUES(?,?)",
                       (chat,int(time.time() if now is None else now)+TRIAL))

def status(db,chat):
    row = db.execute("SELECT trial_end,free FROM access WHERE chat=?", (chat,)).fetchone()
    if not row:
        return "inactive",0
    if row[1]:
        return "free",0
    paid = db.execute("""SELECT max(expires) FROM receipts JOIN invoices USING(token)
                        WHERE chat=? AND refunded=0""",(chat,)).fetchone()[0] or 0
    if paid>time.time():
        return "paid",paid
    if row[0]>time.time():
        return "trial",row[0]
    return "expired",0

def allowed(db,chat):
    return not enabled() or status(db,chat)[0] in ("trial","free","paid")

def due(bot):
    if not enabled():
        return
    now = int(time.time())
    rows = bot.db.execute("""WITH terms AS (
        SELECT a.chat,a.reminded,max(a.trial_end,coalesce(
            (SELECT max(expires) FROM invoices i JOIN receipts USING(token)
             WHERE i.chat=a.chat AND refunded=0),0)) AS ends, coalesce(l.lang,'ru') AS lang
        FROM access a JOIN links USING(chat) LEFT JOIN languages l ON l.uid=links.owner
        WHERE a.free=0)
        SELECT chat,ends,lang FROM terms LEFT JOIN expiry_notice USING(chat)
        WHERE (ends<=? AND (ended IS NULL OR ended!=ends))
           OR (ends>? AND ends<=? AND reminded=0)
        ORDER BY ends LIMIT 10""",(now,now,now+21600)).fetchall()
    for chat,end,lang in rows:
        try:
            if end<=now:
                message = pick(lang,"Доступ приостановлен. Владелец может написать «Подписка».",
                    "Доступ призупинено. Власник може написати «Підписка».",
                    "Access paused. The group owner can use /plan.")
                bot.send(chat,"🍬 "+message+" · 250 ⭐ / 30 "+pick(lang,"дней","днів","days"))
            elif status(bot.db,chat)[0]=="trial":
                label = pick(lang,"Пробный доступ до","Пробний доступ до","Trial until")
                bot.send(chat,"⏳ "+label+" "+date(end)+" · 250 ⭐ / 30 "+pick(lang,"дней","днів","days"))
        except Exception as exc:
            logging.warning("Не удалось отправить напоминание · %s",type(exc).__name__)
            continue
        with bot.db:
            if end<=now:
                bot.db.execute("INSERT OR REPLACE INTO expiry_notice VALUES(?,?)",(chat,end))
            else:
                bot.db.execute("UPDATE access SET reminded=1 WHERE chat=?",(chat,))

def date(ts):
    return datetime.fromtimestamp(ts,timezone.utc).strftime("%d.%m.%Y %H:%M UTC")

def command(bot,msg,cmd):
    chat,uid = msg["chat"]["id"],msg["from"]["id"]
    db,lang = bot.db,bot.lang
    head,*args = cmd.split()
    if head=="grant":
        if not owner(msg):
            return
        if len(args)!=2 or not re.fullmatch("-[0-9]{1,16}",args[0]) or args[1] not in ("+","-"):
            return bot.send(chat,"Доступ чата -1001234567890 +  ·  вместо + укажите − для отмены")
        group = int(args[0])
        if args[1]=="+" and status(db,group)[0]=="paid":
            return bot.send(chat,"Сначала отмените автопродление и дождитесь конца оплаченного срока.")
        with db:
            db.execute("""INSERT INTO access(chat,trial_end,free) VALUES(?,0,?)
                     ON CONFLICT(chat) DO UPDATE SET free=excluded.free""",(group,int(args[1]=="+")))
        return bot.send(chat,f"✅ {group} · {args[1]}")
    support = os.getenv("IRISKA_SUPPORT","").strip()
    if head=="paysupport":
        return bot.send(chat,support or "Оплата отключена. Свяжитесь с владельцем бота.")
    terms = pick(lang,
        "250 ⭐ за 30 дней для одной группы. Автопродление каждые 30 дней до отмены. Отмена в личке · /cancelplan ID. Помощь и возвраты · /paysupport",
        "250 ⭐ за 30 днів для однієї групи. Автопродовження кожні 30 днів до скасування. У приватному чаті · /cancelplan ID. Підтримка й повернення · /paysupport",
        "250 ⭐ per group, renews every 30 days until canceled. DM /cancelplan ID to cancel. Support and refunds · /paysupport")
    if head=="terms":
        return bot.send(chat,terms)
    if head=="cancelplan":
        if chat!=uid or len(args)!=1 or not re.fullmatch("-[0-9]{1,16}",args[0]):
            return bot.send(chat,"🔒 /cancelplan -100… · DM")
        row = db.execute("""SELECT token,first_charge FROM invoices JOIN receipts USING(token)
             WHERE chat=? AND payer=? AND first_charge IS NOT NULL AND canceled=0 AND refunded=0
             AND expires>? ORDER BY expires DESC LIMIT 1""",(int(args[0]),uid,time.time())).fetchone()
        if not row:
            return bot.send(chat,"—")
        bot.api("editUserStarSubscription",user_id=uid,telegram_payment_charge_id=row[1],is_canceled=True)
        with db:
            db.execute("UPDATE invoices SET canceled=1 WHERE token=?",(row[0],))
        return bot.send(chat,pick(lang,"Продление отключено.","Продовження вимкнено.","Renewal canceled."))
    if not enabled():
        return bot.send(chat,pick(lang,"Оплата отключена.","Оплату вимкнено.","Billing disabled."))
    if chat==uid:
        return bot.send(chat,terms)
    state,end = status(db,chat)
    labels = {"inactive":("Сначала подключите журнал","Підключіть журнал","Connect the log first"),
              "trial":("Пробный доступ до","Пробний доступ до","Trial until"),
              "paid":("Оплачено до","Сплачено до","Paid until"),
              "free":("Бессрочно бесплатно","Безстроково безплатно","Free indefinitely"),
              "expired":("Доступ приостановлен","Доступ призупинено","Access paused")}
    title = f"🍬 {chat} · "+pick(lang,*labels[state])+(" "+date(end) if end else "")
    if state!="expired" or bot.member(chat,uid)["status"]!="creator":
        return bot.send(chat,title)
    token = secrets.token_hex(16)
    with db:
        db.execute("INSERT INTO invoices(token,chat,payer,created) VALUES(?,?,?,?)",(token,chat,uid,int(time.time())))
    url = bot.api("createInvoiceLink",title="Iriska · 30 days",description=f"Iriska · {chat} · 250 ⭐ / 30 days",
        payload=token,provider_token="",currency="XTR",prices=[{"label":"Iriska","amount":PRICE}],subscription_period=PERIOD)
    return bot.api("sendMessage",chat_id=chat,text=title+"\n"+terms,
        reply_markup={"inline_keyboard":[[{"text":pick(lang,"Оформить","Оформити","Subscribe")+" · 250 ⭐","url":url}]]})

def invoice(db,data,uid):
    if data.get("currency")!="XTR" or data.get("total_amount")!=PRICE:
        return
    return db.execute("SELECT chat,created FROM invoices WHERE token=? AND payer=?",
                      (data.get("invoice_payload"),uid)).fetchone()

def checkout(db,q,api):
    uid = q["from"]["id"]
    row = invoice(db,q,uid)
    ok = False
    now = int(time.time())
    if enabled() and row and now-900<row[1]<=now and api("getChatMember",chat_id=row[0],user_id=uid)["status"]=="creator":
        with db:
            db.execute("BEGIN IMMEDIATE")
            if status(db,row[0])[0]=="expired":
                ok = bool(db.execute("""UPDATE invoices SET pending=? WHERE token=? AND first_charge IS NULL
                    AND NOT EXISTS(SELECT 1 FROM invoices WHERE chat=? AND pending>?)""",
                    (now+600,q["invoice_payload"],row[0],now)).rowcount)
    api("answerPreCheckoutQuery",pre_checkout_query_id=q["id"],ok=ok,
        **({} if ok else {"error_message":"Запросите новый счёт в группе · /plan"}))

def receipt(bot,msg):
    data = msg.get("successful_payment") or msg.get("refunded_payment")
    uid = msg["from"]["id"]
    db = bot.db
    if msg.get("forward_origin") or msg["chat"]["type"]!="private" or msg["chat"]["id"]!=uid:
        return
    row = invoice(db,data,uid)
    if not row:
        return
    token,charge = data["invoice_payload"],data["telegram_payment_charge_id"]
    refund = "refunded_payment" in msg
    expires = data.get("subscription_expiration_date",0)
    if not refund and (not data.get("is_recurring") or not expires):
        return
    with db:
        if refund:
            if not db.execute("""INSERT INTO receipts VALUES(?,?,0,1) ON CONFLICT(charge)
                DO UPDATE SET refunded=1 WHERE token=excluded.token AND refunded=0""",(charge,token)).rowcount:
                return
        else:
            if not db.execute("INSERT OR IGNORE INTO receipts VALUES(?,?,?,0)",(charge,token,expires)).rowcount:
                return
            db.execute("""UPDATE invoices SET pending=0, first_charge=CASE WHEN ? THEN ? ELSE
                coalesce(first_charge,?) END WHERE token=?""",(bool(data.get("is_first_recurring")),charge,charge,token))
    bot.send(uid,f"Iriska · {row[0]} · "+("↩ 250 ⭐" if refund else "✅ "+date(expires)))
