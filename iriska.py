"""Ириска — модерация Telegram и отдельный журнал."""
import roleplay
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


def command(raw):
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


def telegram(method, **params):
    for attempt in range(3):
        try:
            return request(method, **params)
        except urllib.error.HTTPError as exc:
            with exc:
                if exc.code != 429 or attempt == 2:
                    raise Failure(method) from None
                try:
                    delay = int(json.load(exc)["parameters"]["retry_after"])
                except (OSError, ValueError, KeyError, TypeError):
                    raise Failure(method) from None
            time.sleep(max(1, delay))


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
    if method in ("sendMessage", "forwardMessage"):
        outgoing.wait()
    if method == "restrictChatMember" and not params.get("permissions", {}).get("can_send_messages") and params["until_date"] < time.time() + 40:
        # A short remaining duration may be interpreted as permanent after a retry.
        raise Failure(method)
    url = "https://api.telegram.org/bot" + os.environ["BOT_TOKEN"] + "/" + method
    req = urllib.request.Request(url, json.dumps(params).encode(),
                                 {"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=45) as response:
            data = json.load(response)
        if data.get("ok"):
            return data["result"]
    except urllib.error.HTTPError:
        raise
    except (OSError, ValueError):
        pass
    raise Failure(method)


def person(user):
    name = "@" + user["username"] if user.get("username") else user["first_name"]
    return f"{' '.join(name.split())} [{user['id']}]"


def stamp(ts):
    return datetime.fromtimestamp(ts, KYIV).strftime("%d.%m.%Y %H:%M")


def parse(text):
    parts = text.split(maxsplit=1)
    if not parts or parts[0].lower() not in ("мут", "бан", "предупреждение", "варн"):
        return None
    cmd = parts[0].lower()
    reason = parts[1].strip() if len(parts) > 1 else ""
    seconds = 0
    if cmd == "мут":
        match = re.fullmatch(r"([0-9]{1,6})(?:[ \t]*(минут[ау]?|мин|м|час(?:а|ов)?|ч|день|дня|дней|д|сутки|суток|m|h|d))?(?:\s+(.+))?",
                             reason, re.I | re.S)
        if not match:
            raise ValueError
        number, unit, reason = match.groups()
        seconds = int(number) * {"м":60, "ч":3600, "д":86400, "с":86400,
                                 "m":60, "h":3600, "d":86400}[(unit or "м").lower()[0]]
        if not 60 <= seconds <= 365 * 86400:
            raise ValueError
    elif cmd == "бан" and not reason:
        raise ValueError
    reason = reason or "—"
    if len(reason) > 500:
        raise ValueError
    return cmd, seconds, " ".join(reason.split())


class Bot:
    def __init__(self, db, api=telegram):
        self.db, self.api = db, api
        db.executescript("""
        CREATE TABLE IF NOT EXISTS roleplay(chat INTEGER PRIMARY KEY, adult INTEGER NOT NULL,
          owner INTEGER, token TEXT, expires INTEGER);
        CREATE TABLE IF NOT EXISTS languages(uid INTEGER PRIMARY KEY, lang TEXT);
        CREATE TABLE IF NOT EXISTS warnings(case_id INTEGER PRIMARY KEY, chat INTEGER, target INTEGER, reason TEXT);
        CREATE INDEX IF NOT EXISTS by_member ON warnings(chat,target);
        CREATE TABLE IF NOT EXISTS links(chat INTEGER PRIMARY KEY, dest INTEGER UNIQUE, owner INTEGER);
        CREATE TABLE IF NOT EXISTS cases(id INTEGER PRIMARY KEY, chat INTEGER, msg INTEGER,
          dest INTEGER, evidence INTEGER, report INTEGER, stage TEXT, UNIQUE(chat,msg));
        """)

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

    def handle(self, msg):
        raw = msg.get("text", "").strip()
        actor = msg.get("from")
        if not actor or actor["is_bot"] or msg.get("sender_chat") or msg.get("forward_origin"):
            return
        chat, uid = msg["chat"]["id"], actor["id"]
        group = msg["chat"]["type"] in ("group", "supergroup")
        if "query_id" in msg:
            if group:
                return roleplay.callback(self, msg)
            return
        parsed = command(raw)
        if parsed and parsed[0] == "leave":
            owner = os.environ.get("IRISKA_OWNER_ID", "").strip()
            if group and uid > 0 and str(uid) == owner and not msg.get("via_bot"):
                self.api("leaveChat", chat_id=chat)
                with self.db:
                    self.db.execute("DELETE FROM roleplay WHERE chat=?", (chat,))
            return
        if not parsed and group:
            action = roleplay.parse_action(raw)
            if action:
                return roleplay.play(self, msg, action)
        if not parsed:
            return
        text, lang = parsed
        if text == "lang":
            with self.db:
                self.db.execute("INSERT OR REPLACE INTO languages VALUES(?,?)", (uid,lang))
            return self.send(chat, EN_HELP if lang == "en" else HELP)
        pref = self.db.execute("SELECT lang FROM languages WHERE uid=?", (uid,)).fetchone()
        if pref and pref[0] != lang:
            return
        en = lang == "en"
        guide = EN_HELP if en else HELP
        if text == "help":
            return self.send(chat, guide)
        if text == "settings":
            info = ("Owner · /id in log, /link -100… in group, /unlink to disconnect.\n/lang ru · /lang en" if en else
                             "Владелец · Ириска номер в журнале, Ириска журнал -100… в группе, Ириска отключить журнал для отключения.\nЯзык русский · Язык английский")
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
            members = self.api("getChatAdministrators", chat_id=chat)
            for item in sorted(members, key=lambda m: m["status"] != "creator"):
                if item.get("is_anonymous"):
                    continue
                role = ("Owner" if en else "Владелец") if item["status"] == "creator" else ("Admin" if en else "Администратор")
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
        if en and text == "log":
            raw = {"/id":"ириска номер","/unlink":"ириска отключить журнал"}.get(raw.lower(), re.sub("^/link ", "ириска журнал ",raw,flags=re.I))
        admin = self.member(chat, uid)
        owner = admin["status"] == "creator"
        if not owner and not (admin["status"] == "administrator" and admin.get("can_restrict_members")):
            return
        if owner and raw.lower() == "ириска номер":
            return self.send(chat, f"Group ID: {chat}" if en else f"Номер группы: {chat}")
        if owner and raw.lower() == "ириска отключить журнал":
            self.db.execute("DELETE FROM links WHERE chat=?", (chat,))
            self.db.commit()
            return self.send(chat, "Log disconnected." if en else "Журнал отключён.")
        bind = re.fullmatch(r"ириска\s+журнал\s+(-\d{1,18})", raw, re.I)
        if owner and bind:
            dest = int(bind[1])
            if msg["chat"]["type"] != "supergroup" or not self.valid(chat, dest, uid):
                return self.send(chat, "Use a supergroup and a private log group with the same owner." if en else "Нужны основная супергруппа и отдельный закрытый журнал с тем же владельцем.")
            # Reserve atomically after notifying the destination, never replace a rival link.
            if self.conflict(chat, dest):
                return self.send(chat, "Group already linked. Check your settings." if en else "Группа уже используется. Проверьте привязку.")
            self.send(dest, f"🍬 Log connection request for group {chat}." if en else f"🍬 Запрос подключения журнала группы {chat}.")
            with self.db:
                self.db.execute("BEGIN IMMEDIATE")
                busy = self.conflict(chat, dest)
                if not busy:
                    self.db.execute("INSERT INTO links VALUES(?,?,?) ON CONFLICT(chat) "
                                    "DO UPDATE SET dest=excluded.dest, owner=excluded.owner",
                                    (chat, dest, uid))
            if busy:
                return self.send(chat, "Group already linked. Check your settings." if en else "Группа уже используется. Проверьте привязку.")
            return self.send(chat, "Log connected." if en else "Журнал подключён.")
        if text == "log":
            return
        member_id = None
        explicit = re.fullmatch(r"(мут|бан|варн|предупреждение)\s+([1-9][0-9]{0,15})(?:\s+(.+))?", text, re.I | re.S)
        if explicit and not msg.get("reply_to_message"):
            verb, member_id, rest = explicit.groups()
            if verb.lower() == "мут" and not rest:
                return self.send(chat, "Reply or specify ID and duration." if en else "Ответьте на сообщение или укажите ID и срок.")
            text = verb + " " + (rest or "")
        if re.fullmatch(r"(kick|unmute|unban|warns|unwarn):[0-9]+", text):
            text, member_id = text.split(":")
        if text in ("unmute","unban","kick","warns","unwarn"):
            action = (text, 0, "—")
        else:
            try:
                action = parse(text)
            except ValueError:
                return self.send(chat, guide)
        if not action:
            return
        src = msg.get("reply_to_message", {})
        if member_id:
            member = self.lookup(chat, int(member_id))
            if not member:
                return self.send(chat, "Unknown user ID." if en else "Не удалось проверить ID участника.")
            user = member["user"]
            src = {"from":user,"chat":msg["chat"]}
        target = src.get("from")
        if not target or src.get("sender_chat") or target["is_bot"] or src["chat"]["id"] != chat:
            return self.send(chat, "Reply to a member’s message." if en else "Ответьте на сообщение участника.")
        status = self.member(chat, target["id"])["status"]
        expected = {"unmute":"restricted","unban":"kicked"}.get(action[0],"member")
        if action[0] == "warns":
            return self.warning_count(chat, target, en)
        if status != expected and not (action[0] == "unwarn" and status == "restricted"):
            return self.send(chat, "Invalid member status." if en else "Статус участника не подходит для этой команды.")
        link = self.db.execute("SELECT dest, owner FROM links WHERE chat=?", (chat,)).fetchone()
        if not link or not self.valid(chat, *link):
            return self.send(chat, "The owner needs to check the log connection." if en else "Владельцу нужно проверить привязку журнала.")
        self.moderate(msg, src, link[0], action, en)

    def warning_count(self, chat, target, en):
        count = self.db.execute("SELECT count(*) FROM warnings WHERE chat=? AND target=?",
                                (chat,target["id"])).fetchone()[0]
        return self.send(chat, person(target) + (" · Warnings: " if en else " · Варны: ") + str(count))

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
                result = f"{title} · №{case} · {person(target)} ← {person(msg['from'])}"
                logged = self.send(dest,result)
                stage("записано",report=logged)
                self.send(chat,result)
                stage("готово")
            except Failure:
                stage("проверить отмену")
                self.send(chat, "Check status and log." if en else "Проверьте статус и журнал.")
            return
        try:
            # For a direct ID action the command itself is the audit record.
            evidence = forward(src.get("message_id", mid))
        except Failure:
            stage("нет оригинала")
            return self.send(chat, f"#{case} Forwarding failed. No action taken." if en else f"№{case} Оригинал не удалось переслать. Наказание не применено.")
        stage("оригинал", evidence=evidence)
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
            self.send(dest, f"#{case} Action unconfirmed. Check restrictions." if en else f"№{case} Telegram не подтвердил наказание. Проверьте ограничения.")
            return self.send(chat, f"#{case} Check member status. Cleanup cancelled." if en else f"№{case} Проверьте статус участника. Очистка отменена.")
        stage("уведомление")
        report = (f"{title} · №{case}\nУчастник: {person(target)}\n"
                  f"Администратор: {person(msg['from'])}\nПричина: {reason}\n"
                  f"Выдано: {stamp(now)} (Киев)")
        try:
            if en:
                report = (f"{title} · #{case}\nMember: {person(target)}\n"
                          f"Admin: {person(msg['from'])}\nReason: {reason}\nTime: {stamp(now)} (Kyiv)")
            notice = self.send(chat, report)
            logged = forward(notice)
        except Failure:
            stage("неполный журнал")
            return self.send(chat, f"#{case} Check log and member status. Cleanup cancelled." if en else f"№{case} Отчёт не подтверждён. Проверьте журнал и наказание. Очистка отменена.")
        stage("записано", report=logged)
        failed = False
        for item in dict.fromkeys((src.get("message_id", mid), mid, notice)):
            try:
                self.api("deleteMessage", chat_id=chat, message_id=item)
            except Failure:
                failed = True
        if failed:
            stage("проверить очистку")
            self.send(dest, f"#{case} Check cleanup. Some messages may already be deleted." if en else f"№{case} Проверьте очистку. Некоторые сообщения могли быть уже удалены.")
        else:
            stage("готово")


def candidate(msg):
    raw = msg.get("text", "")
    return command(raw) is not None or roleplay.parse_action(raw) is not None


class Dispatcher:
    """One polling producer, bounded FIFO per chat, shared worker pool."""

    def __init__(self, path, api=telegram, workers=48, capacity=4096):
        self.db = sqlite3.connect(path, timeout=30)
        self.db.execute("PRAGMA journal_mode=WAL")
        Bot(self.db, api)
        self.db.execute("CREATE TABLE IF NOT EXISTS inbox(uid INTEGER PRIMARY KEY, body TEXT)")
        self.ready = queue.Queue()
        self.slots = threading.BoundedSemaphore(capacity)
        self.lock = threading.Lock()
        self.pending = {}
        self.failed = threading.Event()
        self.threads = [threading.Thread(target=self.run, args=(path, api), daemon=True)
                        for _ in range(workers)]
        for thread in self.threads:
            thread.start()
        for uid, body in self.db.execute("SELECT uid,body FROM inbox ORDER BY uid"):
            self.enqueue(uid, json.loads(body))

    def submit(self, updates):
        # The polling offset can advance only after the batch is durable.
        batch = []
        with self.db:
            for item in updates:
                msg = item.get("message", {})
                query = item.get("callback_query")
                if query and query.get("data", "").startswith("rp:"):
                    source = query.get("message") or {}
                    if "chat" not in source or not source.get("date"):
                        continue
                    msg = {"chat": source["chat"], "message_id": source["message_id"],
                           "from": query["from"], "operation": query["data"][3:], "query_id": query["id"]}
                elif "chat" not in msg or not candidate(msg):
                    continue
                uid = item["update_id"]
                if self.db.execute("INSERT OR IGNORE INTO inbox VALUES(?,?)",
                                   (uid, json.dumps(msg, ensure_ascii=False))).rowcount:
                    batch.append((uid, msg))
        for uid, msg in batch:
            self.enqueue(uid, msg)
        self.check()

    def check(self):
        if self.failed.is_set():
            raise RuntimeError("Обработчик остановлен. Перезапустите Ириску для восстановления очереди.")

    def enqueue(self, uid, msg):
        while not self.slots.acquire(timeout=1):
            self.check()
        chat = msg["chat"]["id"]
        with self.lock:
            items = self.pending.setdefault(chat, deque())
            items.append((uid, msg))
            if len(items) == 1:
                self.ready.put(chat)

    def run(self, path, api):
        db = sqlite3.connect(path, timeout=30)
        try:
            bot = Bot(db, api)
            while True:
                chat = self.ready.get()
                if chat is None:
                    return
                with self.lock:
                    uid, msg = self.pending[chat][0]
                try:
                    bot.handle(msg)
                except Failure as exc:
                    print("Ошибка Telegram:", exc, flush=True)
                    try:
                        bot.send(chat, "Telegram error. Check the log before retrying." if (command(msg.get("text","")) or ("","ru"))[1] == "en" else "Ошибка Telegram. Проверьте журнал перед повтором.")
                    except Failure:
                        pass
                with db:
                    db.execute("DELETE FROM inbox WHERE uid=?", (uid,))
                with self.lock:
                    items = self.pending[chat]
                    items.popleft()
                    if items:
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
    pool = Dispatcher(os.getenv("IRISKA_DB", "iriska.sqlite3"), workers=workers)
    offset = 0
    try:
        while True:
            pool.check()
            try:
                updates = telegram("getUpdates", offset=offset, timeout=30, allowed_updates=["message", "callback_query"])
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
