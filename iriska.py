"""Ириска — модерация Telegram и отдельный журнал."""
import http.client
import logging
import secrets
import unicodedata
import roleplay
import languages
import guard
import plans
import stickers
from languages import pick
import queue
import threading
import urllib.error
from collections import deque
import json
import os
import re
import sqlite3
import time
import urllib.request
from datetime import datetime
from zoneinfo import ZoneInfo

RP_USER_SECONDS = 10
RP_CHAT_LIMIT = 10
WINDOW = 60
MAX_AGE = 300
BAN_TTL = 60
LOG = logging.getLogger("iriska")
KYIV = ZoneInfo("Europe/Kyiv")
HELP = """🍬 Ириска · Команды
Кто админ? — команда чата
Кто я — мой профиль
Ответь на сообщение участника или укажи ID после команды
Пример · Мут 123456789 2ч флуд
Мут 24 — запретить писать на 24 минуты
Мут 2ч флуд — на два часа за флуд
Размут — вернуть право писать
Варн — предупредить
Варны — показать активные предупреждения
Снять варн — убрать последнее
Кик — исключить с возможностью вернуться
Бан спам — заблокировать за спам
Разбан 12345 — разрешить вернуться по номеру участника
Для отмены можно указать номер участника из журнала
РП — список ролевых действий
Настройки — журнал, язык и РП 18+
Помощь — открыть эту справку"""
EN_HELP = """🍬 Iriska · Commands
/staff — chat administrators
/me — my profile
Reply to a member’s message
/mute 24 — mute for 24 minutes
/mute 2h flood — mute for two hours
/unmute — restore messaging
/warn — issue a warning
/warns — active warnings
/unwarn — remove the latest warning
/kick — remove without blocking
/ban spam — block for spam
/unban 12345 — allow rejoining by user ID
Use a user ID from the log to undo a restriction
/rp — list roleplay actions
/settings — log, language and 18+ RP
/help — show this guide"""

RU = {"рп":"rp", "рп команды":"rp", "рп-команды":"rp", "помощь":"help", "ириска":"help", "кто админ":"staff",
      "кто администратор":"staff", "админы":"staff", "кто я":"me",
      "настройки":"settings", "размут":"unmute", "снять мут":"unmute",
      "-мут":"unmute", "разбан":"unban", "варны":"warns",
      "снять варн":"unwarn", "-варн":"unwarn", "кик":"kick"}
EN = {"mute":"мут", "ban":"бан", "warn":"варн"}


def addressed(raw, username=None):
    match = re.match(r"^(/\w+)@(\w+)(?=\s|$)", raw)
    if not match:
        return raw
    username = username or os.getenv("IRISKA_USERNAME")
    if username and username.lstrip("@").lower() != match[2].lower():
        return ""
    return match[1] + raw[match.end():]


def command(raw):
    raw = addressed(raw.strip())
    more = languages.extra(raw)
    if more:
        name, _, args = more[0].partition(" ")
        if name=="plan" and args:
            return None
        if name=="stickers" and args and roleplay.normalize(args) not in roleplay.ACTIONS:
            return None
        if name=="guard" and args:
            key,_,tail = args.partition(" ")
            kind = guard.key(key)
            if kind=="trigger" and ("|" not in tail or guard.key(tail.split("|")[0].strip()) not in ("word","phrase","part","exact")):
                return None
            if kind not in ("trigger","room","channels","test","except","include","remove","list","spam","flood","raid"):
                return None
            if kind in ("spam","flood","raid") and guard.key(tail)!="off":
                parts = tail.split(maxsplit=2)
                if len(parts)<2 or not all(x.isdecimal() for x in parts[:2]):
                    return None
                try:
                    if len(parts)>2:
                        guard.action_spec(parts[2])
                except ValueError:
                    return None
            if kind=="room" and not (guard.key(tail)=="off" or re.fullmatch(r"-[0-9]{1,16}",tail)):
                return None
            if kind=="channels" and guard.key(tail) not in ("delete","ban","off"):
                return None
            if kind in ("remove","include","except") and not tail.isdecimal():
                return None
            if kind=="list" and tail:
                return None
        return more
    if raw.lower().split(maxsplit=1)[:1] == ["/start"]:
        return "start", "ru"
    raw = re.sub(r"^/(?=(?:бан|мут|варн|предупреждение|помощь|настройки|админы|кик|разбан|размут)\b)", "", raw, flags=re.I)
    if re.fullmatch(r"ириска,?\s+уйди (?:с|из) чата[.!]?", raw.strip(), re.I):
        return "leave", "ru"
    text = re.sub(r"^(?:ириска\s+|!)", "", raw.strip(), flags=re.I).strip()
    key = " ".join(text.lower().split())
    if key in ("язык русский", "/lang ru", "язык английский", "/lang en"):
        return "lang", "ru" if key in ("язык русский", "/lang ru") else "en"
    if key.endswith("?") and key[:-1].strip() in ("кто админ","кто администратор","кто я"):
        key = key[:-1].strip()
    if key in RU:
        return RU[key], "ru"
    if re.fullmatch(r"(кик|/kick|разбан|размут|снять мут|снять варн|варны|/unban|/unmute|/unwarn|/warns) [1-9][0-9]{0,15}",key):
        name, number = key.rsplit(" ",1)
        return (name[1:] if name.startswith("/") else RU[name]) + ":" + number, "en" if name.startswith("/") else "ru"
    if key.startswith("/") and key[1:] in RU.values():
        return key[1:], "en"
    if raw.lower().startswith("ириска ") and (key in ("номер","отключить журнал") or key.startswith("журнал ")):
        return "log", "ru"
    if key in ("/id", "/unlink") or key.startswith("/link "):
        return "log", "en"
    parts = text.split(maxsplit=1)
    if parts and parts[0].lower() in ("мут","бан","варн","предупреждение"):
        return text, "ru"
    if parts and parts[0].lower() in ("/mute","/ban","/warn"):
        return " ".join([EN[parts[0][1:].lower()], *parts[1:]]), "en"
    return None


class Failure(Exception):
    pass


def log_error(method, code, description):
    text = " ".join(str(description).split())
    token = os.getenv("BOT_TOKEN")
    if token:
        text = text.replace(token, "[скрыто]")
    text = re.sub(r"\d+:[\w-]{12,}", "[скрыто]", text)
    LOG.warning("Telegram %s %s %s", method, code, text[:400])


def telegram(method, **params):
    for attempt in range(3):
        try:
            return request(method, **params)
        except urllib.error.HTTPError as exc:
            with exc:
                try:
                    data = json.load(exc)
                except (OSError, ValueError, http.client.HTTPException):
                    data = {}
                log_error(method, exc.code, data.get("description", exc.reason))
                delay = data.get("parameters", {}).get("retry_after")
                if exc.code != 429 or attempt == 2 or not isinstance(delay, int):
                    raise Failure(method) from None
            time.sleep(max(1, delay))
        except (OSError, http.client.HTTPException, ValueError) as exc:
            log_error(method, "сеть", type(exc).__name__)
            raise Failure(method) from None


class SendGate:
    """Space outgoing messages across all worker threads."""
    def __init__(self, rate=24):
        self.interval = 1 / rate
        self.next_send = 0
        self.lock = threading.Lock()

    def wait(self):
        with self.lock:
            remaining = self.next_send - time.monotonic()
            if remaining > 0:
                time.sleep(remaining)
            self.next_send = time.monotonic() + self.interval


outgoing = SendGate()


def request(method, **params):
    if method in ("sendMessage", "forwardMessage", "sendSticker"):
        outgoing.wait()
    if method == "restrictChatMember" and not params.get("permissions", {}).get("can_send_messages") and params["until_date"] < time.time() + 40:
        # A short remaining duration may be interpreted as permanent after a retry.
        raise Failure(method)
    url = "https://api.telegram.org/bot" + os.environ["BOT_TOKEN"] + "/" + method
    req = urllib.request.Request(url, json.dumps(params).encode(),
                                 {"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=45) as response:
        data = json.load(response)
    if data.get("ok"):
        return data["result"]
    log_error(method, data.get("error_code"), data.get("description"))
    raise Failure(method)


def person(user):
    name = "@" + user["username"] if user.get("username") else user["first_name"]
    return f"{' '.join(name.split())} [{user['id']}]"


def stamp(ts):
    return datetime.fromtimestamp(ts, KYIV).strftime("%d.%m.%Y %H:%M")


class AmbiguousYear(ValueError):
    pass


UNITS = {
    60: "м мин минута минуту минуты минут хв хвилина хвилину хвилини хвилин m min",
    3600: "ч час часа часов г година годину години годин h hour hours",
    86400: "д день дня дней сут сутки суток дні днів доба добу доби діб d day days",
    604800: "н нед неделя неделю недели недель тиж тижд тиждень тижні тижня тижнів w wk week weeks",
    2592000: "мес месяц месяца месяцев міс місяць місяця місяці місяців mo mon month months",
}
SECONDS = {word: value for value, words in UNITS.items() for word in words.split()}


def parse(text):
    parts = text.split(maxsplit=1)
    if not parts or parts[0].lower() not in ("мут", "бан", "предупреждение", "варн"):
        return None
    cmd = parts[0].lower()
    reason = parts[1].strip() if len(parts) > 1 else ""
    seconds = 0
    if cmd == "мут":
        match = re.fullmatch(r"([0-9]{1,6})([^\d\s]*)(?:\s+(.+))?", reason, re.S)
        if not match:
            raise ValueError
        number, suffix, reason = match.groups()
        rest = (reason or "").split(maxsplit=1)
        unit = (suffix or (rest[0] if rest else "")).lower().rstrip(".")
        if unit in ("год", "года", "лет"):
            raise AmbiguousYear
        if unit in SECONDS:
            if not suffix:
                reason = rest[1] if len(rest) > 1 else ""
            seconds = int(number) * SECONDS[unit]
        elif suffix:
            raise ValueError
        else:
            seconds = int(number) * 60
        if not 60 <= seconds <= 365 * 86400:
            raise ValueError
    elif cmd == "бан" and not reason:
        raise ValueError
    reason = reason or "—"
    if len(reason) > 500:
        raise ValueError
    return cmd, seconds, " ".join(reason.split())


def stale(msg):
    # Payment records and migrations are durable facts, never delayed commands.
    return ("date" in msg and "successful_payment" not in msg and "refunded_payment" not in msg
            and msg["date"] < time.time() - MAX_AGE)


def rp_action(msg):
    raw = msg.get("text", "")
    if not command(raw):
        return roleplay.parse_action(raw)


def clean_note(note):
    value = unicodedata.normalize("NFKC", note)
    value = "".join(c for c in value if unicodedata.category(c) != "Cf")
    if re.search(r"@|://|(?:https?|tg|mailto):|[\w-][.。․][\w-]|\bt\s*\.\s*me\b", value, re.I):
        return ""
    return note


def admit(db, msg, action):
    """Called by the single producer inside the inbox transaction."""
    chat = msg["chat"]["id"]
    user = msg.get("from", {}).get("id")
    now = time.time()
    if action:
        reply = msg.get("reply_to_message") or {}
        if not action[2] and (not reply.get("from") or reply.get("sender_chat")
                              or reply.get("chat", {}).get("id") != chat):
            return False
        if action[0] and not db.execute(
                "SELECT 1 FROM roleplay WHERE chat=? AND adult=1", (chat,)).fetchone():
            return False
        kind = "rp"
    elif (chat<0 and not re.match(r"^(?:[!/]|(?:ириска|іриска|iriska)(?:,|\s|$))",
                                  msg.get("text","").strip(),re.I)
          and (command(msg.get("text","")) or ("",))[0] in
              ("help","settings","staff","plan","me","languages","rp")):
        kind = "help"
    else:
        return True
    db.execute("DELETE FROM throttle WHERE stamp<=?", (now - WINDOW,))
    recent = db.execute("SELECT actor,stamp FROM throttle WHERE chat=? AND kind=?",
                        (chat, kind)).fetchall()
    if kind == "help" and recent:
        return False
    if len(recent) >= RP_CHAT_LIMIT or any(
            actor == user and now - stamp < RP_USER_SECONDS for actor, stamp in recent):
        return False
    db.execute("INSERT INTO throttle VALUES(?,?,?,?)", (chat, kind, user, now))
    return True


class Bot:
    def __init__(self, db, api=telegram):
        self.db, self.transport = db, api
        db.executescript(guard.SCHEMA + stickers.SCHEMA + plans.SCHEMA)
        self.lang = "ru"
        self.topic = (None, None)
        db.executescript("""
        CREATE TABLE IF NOT EXISTS throttle(chat INTEGER, kind TEXT, actor INTEGER, stamp REAL);
        CREATE INDEX IF NOT EXISTS throttle_age ON throttle(stamp);
        CREATE INDEX IF NOT EXISTS throttle_chat ON throttle(chat,kind);
        CREATE TABLE IF NOT EXISTS confirmations(token TEXT PRIMARY KEY, chat INTEGER,
          actor INTEGER, prompt INTEGER, expires REAL, body TEXT);
        CREATE TABLE IF NOT EXISTS failures(uid INTEGER PRIMARY KEY, attempts INTEGER, error TEXT);
        CREATE TABLE IF NOT EXISTS roleplay(chat INTEGER PRIMARY KEY, adult INTEGER NOT NULL,
          owner INTEGER, token TEXT, expires INTEGER);
        CREATE TABLE IF NOT EXISTS languages(uid INTEGER PRIMARY KEY, lang TEXT);
        CREATE TABLE IF NOT EXISTS warnings(case_id INTEGER PRIMARY KEY, chat INTEGER, target INTEGER, reason TEXT);
        CREATE INDEX IF NOT EXISTS by_member ON warnings(chat,target);
        CREATE TABLE IF NOT EXISTS links(chat INTEGER PRIMARY KEY, dest INTEGER UNIQUE, owner INTEGER);
        CREATE TABLE IF NOT EXISTS cases(id INTEGER PRIMARY KEY, chat INTEGER, msg INTEGER,
          dest INTEGER, evidence INTEGER, report INTEGER, stage TEXT, UNIQUE(chat,msg));
        """)

    def api(self, method, **params):
        chat, thread = self.topic
        if method in ("sendMessage","sendSticker") and thread and params.get("chat_id") == chat:
            params.setdefault("message_thread_id", thread)
        return self.transport(method, **params)

    def send(self, chat, text):
        return self.api("sendMessage", chat_id=chat, text=text,
                        link_preview_options={"is_disabled": True})["message_id"]

    def member(self, chat, uid):
        return self.api("getChatMember", chat_id=chat, user_id=uid)

    def lookup(self, chat, uid):
        if not 0 < uid < 2**52:
            return None
        try:
            member = self.member(chat, uid)
        except Failure:
            return None
        if member.get("user", {}).get("id") == uid:
            return member

    def valid(self, chat, dest, owner):
        if chat == dest or self.member(chat, owner)["status"] != "creator":
            return False
        info = self.api("getChat", chat_id=dest)
        return (info["type"] in ("group", "supergroup") and not info.get("username")
                and self.member(dest, owner)["status"] == "creator")

    def conflict(self, chat, dest):
        return self.db.execute("SELECT 1 FROM links WHERE chat=? OR dest IN (?,?)",
                               (dest, dest, chat)).fetchone()

    def handle(self, msg, *, admitted=False, confirmed=False):
        if "successful_payment" in msg or "refunded_payment" in msg:
            return plans.receipt(self,msg)
        if stale(msg) and not msg.get("migrate_to_chat_id"):
            return
        chat = msg["chat"]["id"]
        self.topic = chat, msg.get("message_thread_id")
        if msg.get("migrate_to_chat_id"):
            new = msg["migrate_to_chat_id"]
            with self.db:
                for column in ("chat", "dest"):
                    self.db.execute(f"UPDATE links SET {column}=? WHERE {column}=?", (new, chat))
                guard.migrate_room(self.db,chat,new)
                for table in ("warnings","policies","activity","access","expiry_notice","invoices"):
                    self.db.execute(f"UPDATE {table} SET chat=? WHERE chat=?", (new, chat))
            return
        if chat<0 and plans.enabled():
            if self.db.execute("SELECT 1 FROM links LEFT JOIN access USING(chat) WHERE chat=? AND trial_end IS NULL",(chat,)).fetchone():
                plans.start(self.db,chat)
            if not plans.allowed(self.db,chat):
                parsed = command(msg.get("text",""))
                if not (parsed and parsed[0].split(":")[0].split()[0] in (
                        "log","plan","help","lang","languages","settings","leave","terms","paysupport")
                        or msg.get("operation","").startswith(("review:","locale:"))):
                    return
                msg = dict(msg,_no_guard=True)
        if (not msg.get("_no_guard") and not confirmed and not msg.get("query_id")
                and msg["chat"]["type"]=="supergroup" and msg.get("message_id")
                and (msg.get("sender_chat") or msg.get("from") and (msg.get("new_chat_members") or
                    (not msg["from"].get("is_bot") and not msg.get("sender_chat"))))):
            try:
                if guard.inspect(self,msg):
                    return
            except Failure:
                with self.db:
                    changed = self.db.execute("""UPDATE reviews SET state='check'
                        WHERE chat=? AND mid=? AND state='sending'""",(chat,msg["message_id"])).rowcount
                if changed:
                    LOG.warning("Проверьте незавершённое дело защиты")
                return
        if msg.get("sender_chat"):
            return
        if not admitted and "query_id" not in msg:
            with self.db:
                if not admit(self.db, msg, rp_action(msg)):
                    return
        return self.process(msg, confirmed)

    def ask_ban(self, msg, target, reason):
        token = secrets.token_hex(12)
        chat = msg["chat"]["id"]
        buttons = [{"text": title, "callback_data": f"ban:{op}:{token}"}
                   for title, op in ((pick(self.lang,"Забанить","Заблокувати","Ban"), "yes"),
                                     (pick(self.lang,"Отмена","Скасувати","Cancel"), "no"))]
        prompt = self.api("sendMessage", chat_id=chat,
                          text=pick(self.lang,
                              f"Забанить навсегда {person(target)}?\n{reason}\nНа решение — 60 секунд.",
                              f"Заблокувати назавжди {person(target)}?\n{reason}\nЧас на рішення — 60 секунд.",
                              f"Ban {person(target)} permanently?\n{reason}\nConfirm within 60 seconds."),
                          reply_markup={"inline_keyboard": [buttons]})["message_id"]
        with self.db:
            self.db.execute("DELETE FROM confirmations WHERE expires<=?", (time.time(),))
            self.db.execute("INSERT INTO confirmations VALUES(?,?,?,?,?,?)",
                            (token, chat, msg["from"]["id"], prompt, time.time()+BAN_TTL, json.dumps(msg)))

    def confirm_ban(self, msg):
        _, op, token = msg["operation"].split(":", 2)
        chat, actor = msg["chat"]["id"], msg["from"]["id"]
        with self.db:
            row = self.db.execute("""DELETE FROM confirmations WHERE token=? AND chat=?
                AND actor=? AND prompt=? AND expires>? RETURNING body""",
                (token, chat, actor, msg["message_id"], time.time())).fetchone()
        answer = (pick(self.lang,"Проверяю права.","Перевіряю права.","Checking permissions.") if op=="yes"
                  else pick(self.lang,"Отменено.","Скасовано.","Canceled."))
        if not row:
            answer = pick(self.lang,"Кнопка недоступна или время вышло.","Кнопка недоступна або час вийшов.","Button unavailable or expired.")
        try:
            self.api("answerCallbackQuery", callback_query_id=msg["query_id"], text=answer)
        except Failure:
            pass
        if row:
            try:
                self.api("deleteMessage", chat_id=chat, message_id=msg["message_id"])
            except Failure:
                pass
            if op == "yes":
                # Recheck the original actor, target, log and command age.
                return self.handle(json.loads(row[0]), confirmed=True)

    def process(self, msg, confirmed):
        raw = msg.get("text", "").strip()
        actor = msg.get("from")
        if not actor or actor["is_bot"] or msg.get("sender_chat") or msg.get("forward_origin"):
            return
        chat, uid = msg["chat"]["id"], actor["id"]
        pref = self.db.execute("SELECT lang FROM languages WHERE uid=?", (uid,)).fetchone()
        self.lang = pref[0] if pref else "ru"
        group = msg["chat"]["type"] in ("group", "supergroup")
        if "query_id" in msg:
            if msg["operation"].startswith("policy:"):
                return guard.menu(self,msg)
            if msg["operation"].startswith("review:"):
                return guard.callback(self,msg)
            if msg["operation"].startswith("st:"):
                return stickers.manage(self,msg,msg["operation"])
            if msg["operation"].startswith("locale:"):
                _, who, code = msg["operation"].split(":")
                if who != str(uid) or code not in ("ru","uk","en"):
                    return self.api("answerCallbackQuery",callback_query_id=msg["query_id"],text=languages.LANG_MENU[:27])
                self.api("answerCallbackQuery",callback_query_id=msg["query_id"])
                direct = dict(msg,text="/lang "+code)
                del direct["query_id"]
                return self.process(direct, False)
            if group and msg["operation"].startswith("ban:"):
                return self.confirm_ban(msg)
            if group:
                return roleplay.callback(self, msg)
            return
        raw = addressed(raw)
        parsed = command(raw)
        if parsed and not pref:
            self.lang = parsed[1]
        if parsed and parsed[0].split()[0] in ("plan","terms","paysupport","cancelplan","grant"):
            return plans.command(self,msg,parsed[0])
        if (parsed and parsed[0].split()[0]=="stickers") or ("sticker" in msg and not group):
            return stickers.manage(self,msg,parsed[0] if parsed else "")
        if parsed and parsed[0].split()[0]=="guard":
            if msg["chat"]["type"]=="supergroup":
                return guard.configure(self,msg,parsed[0])
            return
        if parsed and parsed[0] == "languages":
            return self.api("sendMessage", chat_id=chat, text=languages.LANG_MENU,
                reply_markup={"inline_keyboard":[[{"text":label,"callback_data":f"locale:{uid}:{code}"}
                for code,label in (("ru","Русский"),("uk","Українська"),("en","English"))]]})
        if parsed and parsed[0] == "start":
            if msg["chat"]["type"] == "private":
                if self.lang != "ru":
                    return self.send(chat, pick(self.lang,"","🍬 Я Іриска. Додайте мене адміністратором до групи та закритого журналу того ж власника. Введіть «Налаштування».","🍬 Add me as admin in the group and a private log with the same owner. Open /settings.")+"\n"+languages.LANG_MENU)
                return self.send(chat, "🍬 Я Ириска. Помогаю модерировать чаты и веду журнал. "
                                 "Добавьте меня администратором в основную супергруппу и закрытый журнал "
                                 "одного владельца. В журнале напишите «Ириска номер», "
                                 "в основной группе — «Ириска журнал НОМЕР». Справка — «Ириска помощь».\n"+languages.LANG_MENU)
            return
        if parsed and parsed[0] == "leave":
            owner = os.environ.get("IRISKA_OWNER_ID", "").strip()
            if group and uid > 0 and str(uid) == owner and not msg.get("via_bot"):
                self.api("leaveChat", chat_id=chat)
                with self.db:
                    self.db.execute("DELETE FROM roleplay WHERE chat=?", (chat,))
            return
        if not parsed and group:
            action = roleplay.parse_action(raw)
            if action and not pref:
                self.lang = roleplay.language(raw)
            if action:
                if action[0] and not roleplay.enabled(self, chat):
                    return
                result = roleplay.play(self, msg, (*action[:3], clean_note(action[3])))
                if isinstance(result,dict):
                    try:
                        stickers.show(self,chat,action[1])
                    except Failure:
                        LOG.warning("Стикер недоступен")
                return result
        if not parsed:
            return
        text, lang = parsed
        if text == "lang":
            with self.db:
                self.db.execute("INSERT OR REPLACE INTO languages VALUES(?,?)", (uid,lang))
            self.lang = lang
            text = "help"
        if text.startswith("log:"):
            op = text[4:]
            raw = {"id":"ириска номер","unlink":"ириска отключить журнал"}.get(op,"ириска журнал "+op[4:])
            text = "log"
        lang = self.lang
        en = lang == "en"
        guide = pick(lang, HELP+"\nЯзык · Защита · Подписка", languages.UK_HELP, EN_HELP+"\n/language · /guard · /plan")
        if text == "help":
            return self.send(chat, guide)
        if text == "settings":
            info = ("Owner · /id in log, /link -100… in group, /unlink to disconnect.\n/lang ru · /lang en" if en else
                             "Владелец · Ириска номер в журнале, Ириска журнал -100… в группе, Ириска отключить журнал для отключения.\nЯзык русский · Язык английский")
            if lang == "uk":
                info = "Власник · Іриска номер у журналі, Іриска підключити журнал -100… у групі, Іриска відключити журнал."
            info += "\n🌐 Язык · Мова · Language   |   🛡 Защита · Захист · Guard"
            if group and self.member(chat, uid)["status"] == "creator":
                return roleplay.panel(self, chat, info, en)
            return self.send(chat, info)
        if not group:
            return
        if text == "rp":
            return roleplay.guide(self, chat)
        if text == "me":
            return self.send(chat, "👤 " + person(actor))
        if text == "staff":
            lines = ["👑 Chat staff" if en else "👑 Администрация чата"]
            if lang == "uk":
                lines = ["👑 Адміністрація чату"]
            members = self.api("getChatAdministrators", chat_id=chat)
            for item in sorted(members, key=lambda m: m["status"] != "creator"):
                if item.get("is_anonymous"):
                    continue
                role = ("Owner" if en else "Владелец") if item["status"] == "creator" else ("Admin" if en else "Администратор")
                if lang == "uk":
                    role = "Власник" if item["status"]=="creator" else "Адміністратор"
                name = item["user"].get("username")
                title = " ".join(item.get("custom_title","").split())
                line = role + " · " + ("@" + name if name else " ".join(item["user"]["first_name"].split()))
                if title:
                    line += " · " + title
                if sum(map(len,lines)) + len(line) + len(lines) > 3900:
                    self.send(chat, "\n".join(lines))
                    lines = lines[:1]
                lines.append(line)
            return self.send(chat, "\n".join(lines))
        if text == "log" and raw.startswith("/"):
            raw = {"/id":"ириска номер","/unlink":"ириска отключить журнал"}.get(raw.lower(), re.sub("^/link ", "ириска журнал ",raw,flags=re.I))
        admin = self.member(chat, uid)
        owner = admin["status"] == "creator"
        if not owner and not (admin["status"] == "administrator" and admin.get("can_restrict_members")):
            return
        if owner and raw.lower() == "ириска номер":
            return self.send(chat, pick(self.lang, f"Номер группы: {chat}",
                        f"Номер групи: {chat}", f"Group ID: {chat}"))
        if owner and raw.lower() == "ириска отключить журнал":
            with self.db:
                self.db.execute("DELETE FROM links WHERE chat=?", (chat,))
                self.db.execute("DELETE FROM policies WHERE chat=?", (chat,))
                self.db.execute("DELETE FROM activity WHERE chat=?", (chat,))
                self.db.execute("UPDATE reviews SET state='closed' WHERE chat=? AND state IN ('open','confirm')",(chat,))
            return self.send(chat, pick(self.lang, "Журнал отключён.",
                        "Журнал відключено.", "Log disconnected."))
        bind = re.fullmatch(r"ириска\s+журнал\s+(-\d{1,18})", raw, re.I)
        if owner and bind:
            dest = int(bind[1])
            if msg["chat"]["type"] != "supergroup" or not self.valid(chat, dest, uid):
                return self.send(chat, pick(self.lang, "Нужны основная супергруппа и отдельный закрытый журнал с тем же владельцем.",
                        "Потрібна супергрупа й окремий закритий журнал того самого власника.", "Use a supergroup and a private log group with the same owner."))
            # Reserve atomically after notifying the destination, never replace a rival link.
            if self.conflict(chat, dest):
                return self.send(chat, pick(self.lang, "Группа уже используется. Проверьте привязку.",
                        "Група вже використовується. Перевірте прив’язку.", "Group already linked. Check your settings."))
            self.send(dest, pick(self.lang, f"🍬 Запрос подключения журнала группы {chat}.",
                        f"🍬 Запит на підключення журналу групи {chat}.", f"🍬 Log connection request for group {chat}."))
            with self.db:
                self.db.execute("BEGIN IMMEDIATE")
                busy = self.conflict(chat, dest)
                if not busy:
                    self.db.execute("INSERT INTO links VALUES(?,?,?) ON CONFLICT(chat) "
                                    "DO UPDATE SET dest=excluded.dest, owner=excluded.owner",
                                    (chat, dest, uid))
            if busy:
                return self.send(chat, pick(self.lang, "Группа уже используется. Проверьте привязку.",
                        "Група вже використовується. Перевірте прив’язку.", "Group already linked. Check your settings."))
            plans.start(self.db,chat)
            return self.send(chat, pick(self.lang, "Журнал подключён.",
                        "Журнал підключено.", "Log connected."))
        if text == "log":
            return
        member_id = None
        explicit = re.fullmatch(r"(мут|бан|варн|предупреждение)\s+([1-9][0-9]{0,15})(?:\s+(.+))?", text, re.I | re.S)
        if explicit and not msg.get("reply_to_message"):
            verb, member_id, rest = explicit.groups()
            if verb.lower() == "мут" and not rest:
                return self.send(chat, pick(self.lang, "Ответьте на сообщение или укажите ID и срок.",
                        "Дайте відповідь на повідомлення або вкажіть ID і тривалість.", "Reply or specify ID and duration."))
            text = verb + " " + (rest or "")
        if re.fullmatch(r"(kick|unmute|unban|warns|unwarn):[0-9]+", text):
            text, member_id = text.split(":")
        if text in ("unmute","unban","kick","warns","unwarn"):
            action = (text, 0, "—")
        else:
            try:
                action = parse(text)
            except AmbiguousYear:
                return self.send(chat,pick(self.lang,
                    "Уточните срок. Вы имели в виду час или год? Напишите «1 ч» или «365 дней».",
                    "Уточніть строк. Напишіть «1 година» або «365 днів».","Use 1h or 365d to clarify the duration."))
            except ValueError:
                return self.send(chat, guide)
        if not action:
            return
        src = msg.get("reply_to_message", {})
        if member_id:
            member = self.lookup(chat, int(member_id))
            if not member:
                return self.send(chat, pick(self.lang, "Не удалось проверить ID участника.",
                        "Не вдалося перевірити ID учасника.", "Unknown user ID."))
            user = member["user"]
            src = {"from":user,"chat":msg["chat"]}
        target = src.get("from")
        if not target or src.get("sender_chat") or target["is_bot"] or src["chat"]["id"] != chat:
            return self.send(chat, pick(self.lang, "Ответьте на сообщение участника.",
                        "Дайте відповідь на повідомлення учасника.", "Reply to a member’s message."))
        current = self.member(chat, target["id"])
        status = current["status"]
        if action[0] == "warns":
            return self.warning_count(chat, target, en)
        present = status == "member" or (status == "restricted" and current.get("is_member") is True)
        allowed = {"бан": status in ("member", "restricted", "left"),
                   "kick": present, "мут": present, "unmute": status == "restricted",
                   "unban": status == "kicked", "unwarn": status in ("member", "restricted")}
        if not allowed.get(action[0], status == "member"):
            return self.send(chat, pick(self.lang, "Статус участника не подходит для этой команды.",
                        "Статус учасника не підходить для цієї команди.", "Invalid member status."))
        link = self.db.execute("SELECT dest, owner FROM links WHERE chat=?", (chat,)).fetchone()
        if not link or not self.valid(chat, *link):
            return self.send(chat, pick(self.lang, "Владельцу нужно проверить привязку журнала.",
                        "Власнику потрібно перевірити підключення журналу.", "The owner needs to check the log connection."))
        if (action[0] == "бан" and not confirmed and len(action[2].split()) > 3
                and not re.match(r"^(?:[!/]|ириска\s)", raw, re.I)):
            return self.ask_ban(msg, target, action[2])
        if not stale(msg):
            self.moderate(msg, src, link[0], action, en)

    def warning_count(self, chat, target, en):
        count = self.db.execute("SELECT count(*) FROM warnings WHERE chat=? AND target=?",
                                (chat,target["id"])).fetchone()[0]
        return self.send(chat, person(target) + pick(self.lang," · Варны: "," · Попередження: "," · Warnings: ") + str(count))

    def moderate(self, msg, src, dest, action, en=False):
        chat, mid = msg["chat"]["id"], msg["message_id"]
        cur = self.db.execute("INSERT OR IGNORE INTO cases(chat,msg,dest,stage) VALUES(?,?,?,?)",
                              (chat, mid, dest, "начато"))
        self.db.commit()
        if not cur.rowcount:
            return
        case = cur.lastrowid

        def stage(label, evidence=None, report=None):
            self.db.execute("""UPDATE cases SET stage=?, evidence=coalesce(?,evidence),
                              report=coalesce(?,report) WHERE id=?""", (label, evidence, report, case))
            self.db.commit()

        def forward(message_id):
            return self.api("forwardMessage", chat_id=dest, from_chat_id=chat,
                            message_id=message_id)["message_id"]

        cmd, seconds, reason = action
        target = src["from"]
        if cmd in ("unmute","unban","unwarn"):
            # The referenced message is not an offence. Keep it intact.
            try:
                if cmd == "unmute":
                    member = self.member(chat, target["id"])
                    permissions = {key: True for key in member if key.startswith("can_")}
                    if member["status"] != "restricted" or member.get("can_send_messages"):
                        raise Failure("not muted")
                    if "can_send_messages" not in permissions:
                        raise Failure("permissions")
                    self.api("restrictChatMember", chat_id=chat, user_id=target["id"],
                             permissions=permissions, until_date=0)
                elif cmd == "unban":
                    self.api("unbanChatMember", chat_id=chat, user_id=target["id"], only_if_banned=True)
                else:
                    with self.db:
                        removed = self.db.execute("DELETE FROM warnings WHERE case_id=(SELECT max(case_id) FROM warnings WHERE chat=? AND target=?)",
                                                  (chat,target["id"])).rowcount
                    if not removed:
                        stage("нет варнов")
                        return self.warning_count(chat,target,en)
                stage("уведомление")
                title = {"unmute":("Размут","Unmuted"), "unban":("Разбан","Unbanned"),
                         "unwarn":("Снят варн","Warning removed")}[cmd][en]
                if self.lang=="uk":
                    title = {"unmute":"Мут знято","unban":"Бан знято","unwarn":"Попередження знято"}[cmd]
                result = f"{title} · №{case} · {person(target)} ← {person(msg['from'])}"
                logged = self.send(dest,result)
                stage("записано",report=logged)
                self.send(chat,result)
                stage("готово")
            except Failure:
                stage("проверить отмену")
                self.send(chat, pick(self.lang, "Проверьте статус и журнал.",
                        "Перевірте статус та журнал.", "Check status and log."))
            return
        try:
            # For a direct ID action the command itself is the audit record.
            evidence = forward(src.get("message_id", mid))
        except Failure:
            stage("нет оригинала")
            return self.send(chat, pick(self.lang, f"№{case} Оригинал не удалось переслать. Наказание не применено.",
                        f"№{case} Не вдалося переслати оригінал. Покарання не застосовано.", f"#{case} Forwarding failed. No action taken."))
        stage("оригинал", evidence=evidence)
        if stale(msg):
            stage("просрочено")
            return self.send(dest, f"№{case} Срок команды истёк. Наказание не применено.")
        now = int(time.time())
        title = "⚠️ Warning" if en else "⚠️ Предупреждение"
        try:
            if cmd == "мут":
                self.api("restrictChatMember", chat_id=chat, user_id=target["id"],
                         permissions={"can_send_messages": False}, until_date=now + seconds)
                title = f"🔇 Muted for {seconds // 60} min until {stamp(now + seconds)}" if en else f"🔇 Мут на {seconds // 60} мин. до {stamp(now + seconds)}"
            elif cmd == "бан":
                self.api("banChatMember", chat_id=chat, user_id=target["id"])
                title = "🚫 Permanent ban" if en else "🚫 Бессрочный бан"
            elif cmd == "kick":
                self.api("unbanChatMember", chat_id=chat, user_id=target["id"], only_if_banned=False)
                title = "👋 Kicked" if en else "👋 Исключён из чата"
            else:
                with self.db:
                    self.db.execute("INSERT INTO warnings VALUES(?,?,?,?)", (case,chat,target["id"],reason))
        except Failure:
            stage("нет подтверждения")
            self.send(dest, pick(self.lang, f"№{case} Telegram не подтвердил наказание. Проверьте ограничения.",
                        f"№{case} Дію не підтверджено. Перевірте обмеження.", f"#{case} Action unconfirmed. Check restrictions."))
            return self.send(chat, pick(self.lang, f"№{case} Проверьте статус участника. Очистка отменена.",
                        f"№{case} Перевірте статус учасника. Очищення скасовано.", f"#{case} Check member status. Cleanup cancelled."))
        stage("уведомление")
        report = (f"{title} · №{case}\nУчастник: {person(target)}\n"
                  f"Администратор: {person(msg['from'])}\nПричина: {reason}\n"
                  f"Выдано: {stamp(now)} (Киев)")
        try:
            if self.lang == "uk":
                title = {"мут":f"🔇 Мут на {seconds // 60} хв до {stamp(now + seconds)}",
                         "бан":"🚫 Безстроковий бан","kick":"👋 Виключено з чату"}.get(cmd,"⚠️ Попередження")
                report = (f"{title} · №{case}\nУчасник: {person(target)}\nАдміністратор: {person(msg['from'])}"
                          f"\nПричина: {reason}\nЧас: {stamp(now)} (Київ)")
            if en:
                report = (f"{title} · #{case}\nMember: {person(target)}\n"
                          f"Admin: {person(msg['from'])}\nReason: {reason}\nTime: {stamp(now)} (Kyiv)")
            notice = self.send(chat, report)
            logged = forward(notice)
        except Failure:
            stage("неполный журнал")
            return self.send(chat, pick(self.lang, f"№{case} Отчёт не подтверждён. Проверьте журнал и наказание. Очистка отменена.",
                        f"№{case} Перевірте журнал та обмеження. Очищення скасовано.", f"#{case} Check log and member status. Cleanup cancelled."))
        stage("записано", report=logged)
        failed = False
        for item in dict.fromkeys((src.get("message_id", mid), mid, notice)):
            try:
                self.api("deleteMessage", chat_id=chat, message_id=item)
            except Failure:
                failed = True
        if failed:
            stage("проверить очистку")
            self.send(dest, pick(self.lang, f"№{case} Проверьте очистку. Некоторые сообщения могли быть уже удалены.",
                        f"№{case} Перевірте очищення. Деякі повідомлення вже могли видалити.", f"#{case} Check cleanup. Some messages may already be deleted."))
        else:
            stage("готово")


def candidate(msg):
    raw = msg.get("text", "")
    return command(raw) is not None or roleplay.parse_action(raw) is not None


class Dispatcher:
    """Single producer, bounded queues, FIFO per chat within each priority."""

    def __init__(self, path, api=telegram, workers=48, capacity=4096):
        self.api = api
        self.db = sqlite3.connect(path, timeout=30)
        self.db.execute("PRAGMA journal_mode=WAL")
        Bot(self.db, api)
        self.db.execute("CREATE TABLE IF NOT EXISTS inbox(uid INTEGER PRIMARY KEY, body TEXT)")
        self.next_cleanup = 0
        self.ready = queue.Queue()
        self.slots = threading.BoundedSemaphore(capacity)
        self.lock = threading.Lock()
        self.pending = {}
        self.failed = threading.Event()
        self.threads = [threading.Thread(target=self.run, args=(path, api), daemon=True)
                        for _ in range(workers)]
        for thread in self.threads:
            thread.start()
        saved = self.db.execute("SELECT uid,body FROM inbox ORDER BY uid").fetchall()
        self.schedule([(uid, json.loads(body)) for uid, body in saved])

    def schedule(self, batch):
        # Preserve FIFO within each priority class, including after a restart.
        for uid, msg in sorted(batch, key=lambda pair: bool(rp_action(pair[1]))):
            if (stale(msg) and not msg.get("migrate_to_chat_id")) or self.db.execute(
                    "SELECT 1 FROM failures WHERE uid=? AND attempts>=2", (uid,)).fetchone():
                with self.db:
                    self.db.execute("DELETE FROM inbox WHERE uid=?", (uid,))
                continue
            self.enqueue(uid, msg)

    def submit(self, updates):
        # The polling offset can advance only after the batch is durable.
        batch = []
        for item in updates:
            if "pre_checkout_query" in item:
                try:
                    plans.checkout(self.db,item["pre_checkout_query"],self.api)
                except Exception as exc:
                    self.db.rollback()
                    LOG.warning("Проверка счёта не подтверждена · %s",type(exc).__name__)
        with self.db:
            if time.monotonic() >= self.next_cleanup:
                self.db.execute("DELETE FROM confirmations WHERE expires<=?", (time.time(),))
                self.db.execute("DELETE FROM sticker_edit WHERE expires<=?", (time.time(),))
                self.db.execute("DELETE FROM invoices WHERE created<? AND pending=0 AND first_charge IS NULL AND NOT EXISTS (SELECT 1 FROM receipts WHERE receipts.token=invoices.token)",(time.time()-86400,))
                self.db.execute("DELETE FROM activity WHERE ts<?", (time.time()-610,))
                self.db.execute("DELETE FROM reviews WHERE ts<?", (time.time()-30*86400,))
                self.next_cleanup = time.monotonic() + BAN_TTL
            for item in updates:
                msg = item.get("message", {})
                if "chat_member" in item:
                    msg = guard.join_message(item)
                    if not msg:
                        continue
                query = item.get("callback_query")
                if query:
                    data = query.get("data", "")
                    source = query.get("message") or {}
                    if not (re.fullmatch(r"policy:(?:home|rules|(?:flood|spam|raid)(?::(?:on|off))?)",data)
                            or re.fullmatch(r"review:[0-9a-f]{24}:(?:skip|warn|mute|delete|kick|ask|ban)",data)
                            or re.fullmatch(r"st:(?:menu|(?:pick|del):[0-9]{1,2})",data)
                            or re.fullmatch(r"locale:[0-9]+:(?:en|uk|ru)",data) or data.startswith("rp:") or re.fullmatch(r"ban:(yes|no):[0-9a-f]{24}", data)):
                        continue
                    if "chat" not in source or not source.get("date"):
                        continue
                    msg = {"chat": source["chat"], "message_id": source["message_id"],
                           "message_thread_id": source.get("message_thread_id"),
                           "from": query["from"], "operation": data[3:] if data.startswith("rp:") else data,
                           "query_id": query["id"], "date": int(time.time())}
                elif ("successful_payment" in msg or "refunded_payment" in msg) and "chat" in msg:
                    pass
                elif "chat" not in msg or (stale(msg) and not msg.get("migrate_to_chat_id")):
                    continue
                elif not msg.get("migrate_to_chat_id"):
                    raw = addressed(msg.get("text", "").strip())
                    actor = msg.get("from") or {}
                    if actor.get("is_bot",True) and not msg.get("sender_chat") and not msg.get("new_chat_members"):
                        continue
                    monitor = msg["chat"]["type"]=="supergroup" and self.db.execute(
                        "SELECT 1 FROM policies WHERE chat=?", (msg["chat"]["id"],)).fetchone()
                    if msg.get("sender_chat"):
                        if not monitor or msg["sender_chat"].get("type")!="channel" or msg.get("is_automatic_forward"):
                            continue
                    direct = "sticker" in msg and stickers.owner(msg)
                    if not monitor and not direct and (not raw or not candidate(msg) or msg.get("forward_origin")):
                        continue
                    if not msg.get("sender_chat") and not admit(self.db, msg, rp_action(msg)):
                        continue
                    msg = dict(msg, _admitted=True)
                uid = item["update_id"]
                if self.db.execute("SELECT 1 FROM failures WHERE uid=? AND attempts>=2", (uid,)).fetchone():
                    continue
                if self.db.execute("INSERT OR IGNORE INTO inbox VALUES(?,?)",
                                   (uid, json.dumps(msg, ensure_ascii=False))).rowcount:
                    batch.append((uid, msg))
        self.schedule(batch)
        self.check()

    def check(self):
        if self.failed.is_set():
            raise RuntimeError("Обработчик остановлен. Перезапустите Ириску для восстановления очереди.")

    def enqueue(self, uid, msg):
        while not self.slots.acquire(timeout=1):
            self.check()
        # Serialize migration with commands arriving under the new chat ID.
        chat = msg.get("migrate_to_chat_id") or msg["chat"]["id"]
        with self.lock:
            fresh = chat not in self.pending
            queues = self.pending.setdefault(chat, (deque(), deque()))
            queues[int(bool(rp_action(msg)))].append((uid, msg))
            if fresh:
                self.ready.put(chat)

    def execute(self, bot, uid, msg):
        db = bot.db
        while True:
            try:
                bot.handle(msg, admitted=msg.get("_admitted", False))
                return
            except Exception as exc:
                db.rollback()
                # Never log message bodies, URLs, exception payloads or credentials.
                error = type(exc).__name__
                with db:
                    attempts = db.execute("""INSERT INTO failures VALUES(?,1,?)
                        ON CONFLICT(uid) DO UPDATE SET attempts=attempts+1,error=excluded.error
                        RETURNING attempts""", (uid, error)).fetchone()[0]
                LOG.error("Сбой команды %s, попытка %s: %s", uid, attempts, error)
                if attempts >= 2:
                    return
                # Cases already started must not repeat a potentially successful sanction.
                if db.execute("SELECT 1 FROM cases WHERE chat=? AND msg=?",
                              (msg["chat"]["id"], msg.get("message_id"))).fetchone():
                    return

    def run(self, path, api):
        db = sqlite3.connect(path, timeout=30)
        try:
            bot = Bot(db, api)
            while True:
                chat = self.ready.get()
                if chat is None:
                    return
                with self.lock:
                    normal, rp = self.pending[chat]
                    uid, msg = (normal or rp).popleft()
                self.execute(bot, uid, msg)
                with db:
                    db.execute("DELETE FROM inbox WHERE uid=?", (uid,))
                    db.execute("DELETE FROM failures WHERE uid=? AND attempts<2", (uid,))
                with self.lock:
                    if normal or rp:
                        self.ready.put(chat)
                    else:
                        del self.pending[chat]
                self.slots.release()
                self.ready.task_done()
        except Exception:
            self.failed.set()
            raise
        finally:
            db.close()

    def close(self):
        while True:
            self.check()
            with self.lock:
                if not self.pending:
                    break
            time.sleep(.01)
        for thread in self.threads:
            self.ready.put(None)
        for thread in self.threads:
            thread.join()
        self.db.close()


def main():
    if not os.getenv("BOT_TOKEN"):
        raise SystemExit("Задайте BOT_TOKEN.")
    workers = int(os.getenv("IRISKA_WORKERS", "48"))
    if not 1 <= workers <= 128:
        raise SystemExit("IRISKA_WORKERS: 1..128")
    while True:
        try:
            os.environ["IRISKA_USERNAME"] = telegram("getMe")["username"]
            break
        except Failure:
            time.sleep(5)
    pool = Dispatcher(os.getenv("IRISKA_DB", "iriska.sqlite3"), workers=workers)
    reminders = Bot(pool.db)
    next_notice = 0
    offset = 0
    try:
        while True:
            pool.check()
            if time.monotonic()>=next_notice:
                next_notice = time.monotonic()+60
                try:
                    plans.due(reminders)
                except Failure:
                    LOG.warning("Напоминание не доставлено")
            try:
                updates = telegram("getUpdates", offset=offset, timeout=30, allowed_updates=["message", "callback_query","pre_checkout_query","chat_member"])
            except Failure:
                print("Не удалось получить события Telegram.", flush=True)
                time.sleep(5)
                continue
            if updates:
                pool.submit(updates)
                offset = updates[-1]["update_id"] + 1
    finally:
        pool.close()


if __name__ == "__main__":
    main()
