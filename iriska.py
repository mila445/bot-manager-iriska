"""Ириска — модерация Telegram и отдельный журнал."""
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
HELP = """🍬 Ириска
Владелец пишет «Ириска номер» в закрытом журнале, затем «Ириска журнал -100…» в основной группе. Отключение — «Ириска отключить журнал».
Ответьте на сообщение участника одной из команд:
Мут 2 часа мат
Бан реклама
Предупреждение флуд
Перед командой можно поставить ! или написать Ириска."""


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
    if method == "restrictChatMember" and params["until_date"] < time.time() + 40:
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
    if len(parts) < 2:
        raise ValueError
    cmd, reason = parts
    cmd = cmd.lower()
    seconds = 0
    if cmd == "мут":
        match = re.fullmatch(r"(\d{1,5})\s*(м|мин|минут[ау]?|ч|час(?:а|ов)?|д|день|дня|дней|сутки|суток)\s+(.+)",
                             reason, re.I | re.S)
        if not match:
            raise ValueError
        number, unit, reason = match.groups()
        seconds = int(number) * {"м": 60, "ч": 3600, "д": 86400, "с": 86400}[unit.lower()[0]]
        if not 60 <= seconds <= 365 * 86400:
            raise ValueError
    if len(reason) > 500:
        raise ValueError
    return cmd, seconds, " ".join(reason.split())


class Bot:
    def __init__(self, db, api=telegram):
        self.db, self.api = db, api
        db.executescript("""
        CREATE TABLE IF NOT EXISTS links(chat INTEGER PRIMARY KEY, dest INTEGER UNIQUE, owner INTEGER);
        CREATE TABLE IF NOT EXISTS cases(id INTEGER PRIMARY KEY, chat INTEGER, msg INTEGER,
          dest INTEGER, evidence INTEGER, report INTEGER, stage TEXT, UNIQUE(chat,msg));
        """)

    def send(self, chat, text):
        return self.api("sendMessage", chat_id=chat, text=text,
                        link_preview_options={"is_disabled": True})["message_id"]

    def member(self, chat, uid):
        return self.api("getChatMember", chat_id=chat, user_id=uid)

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
        if raw.lower() in ("ириска помощь", "!помощь", "ириска"):
            return self.send(chat, HELP)
        if msg["chat"]["type"] not in ("group", "supergroup"):
            return
        text = re.sub(r"^(?:ириска\s+|!)", "", raw, flags=re.I)
        if not text.strip() or text.split(maxsplit=1)[0].lower() not in (
                "номер", "журнал", "отключить", "мут", "бан", "варн", "предупреждение"):
            return
        admin = self.member(chat, uid)
        owner = admin["status"] == "creator"
        if not owner and not (admin["status"] == "administrator" and admin.get("can_restrict_members")):
            return
        if owner and raw.lower() == "ириска номер":
            return self.send(chat, f"Номер группы: {chat}")
        if owner and raw.lower() == "ириска отключить журнал":
            self.db.execute("DELETE FROM links WHERE chat=?", (chat,))
            self.db.commit()
            return self.send(chat, "Журнал отключён.")
        bind = re.fullmatch(r"ириска\s+журнал\s+(-\d{1,18})", raw, re.I)
        if owner and bind:
            dest = int(bind[1])
            if msg["chat"]["type"] != "supergroup" or not self.valid(chat, dest, uid):
                return self.send(chat, "Нужны основная супергруппа и отдельный закрытый журнал с тем же владельцем.")
            # Reserve atomically after notifying the destination, never replace a rival link.
            if self.conflict(chat, dest):
                return self.send(chat, "Группа уже используется. Проверьте привязку.")
            self.send(dest, f"🍬 Запрос подключения журнала группы {chat}.")
            with self.db:
                self.db.execute("BEGIN IMMEDIATE")
                busy = self.conflict(chat, dest)
                if not busy:
                    self.db.execute("INSERT INTO links VALUES(?,?,?) ON CONFLICT(chat) "
                                    "DO UPDATE SET dest=excluded.dest, owner=excluded.owner",
                                    (chat, dest, uid))
            if busy:
                return self.send(chat, "Группа уже используется. Проверьте привязку.")
            return self.send(chat, "Журнал подключён.")
        try:
            action = parse(text)
        except ValueError:
            return self.send(chat, HELP)
        if not action:
            return
        src = msg.get("reply_to_message", {})
        target = src.get("from")
        if not target or src.get("sender_chat") or target["is_bot"] or src["chat"]["id"] != chat:
            return self.send(chat, "Ответьте на сообщение участника.")
        if self.member(chat, target["id"])["status"] != "member":
            return self.send(chat, "Команда доступна только для обычных участников без ограничений.")
        link = self.db.execute("SELECT dest, owner FROM links WHERE chat=?", (chat,)).fetchone()
        if not link or not self.valid(chat, *link):
            return self.send(chat, "Владельцу нужно проверить привязку журнала.")
        self.moderate(msg, src, link[0], action)

    def moderate(self, msg, src, dest, action):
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

        try:
            evidence = forward(src["message_id"])
        except Failure:
            stage("нет оригинала")
            return self.send(chat, f"№{case} Оригинал не удалось переслать. Наказание не применено.")
        stage("оригинал", evidence=evidence)
        cmd, seconds, reason = action
        target = src["from"]
        now = int(time.time())
        title = "⚠️ Предупреждение"
        try:
            if cmd == "мут":
                self.api("restrictChatMember", chat_id=chat, user_id=target["id"],
                         permissions={"can_send_messages": False}, until_date=now + seconds)
                title = f"🔇 Мут на {seconds // 60} мин. до {stamp(now + seconds)}"
            elif cmd == "бан":
                self.api("banChatMember", chat_id=chat, user_id=target["id"])
                title = "🚫 Бессрочный бан"
        except Failure:
            stage("нет подтверждения")
            self.send(dest, f"№{case} Telegram не подтвердил наказание. Проверьте ограничения.")
            return self.send(chat, f"№{case} Проверьте статус участника. Очистка отменена.")
        stage("уведомление")
        report = (f"{title} · №{case}\nУчастник: {person(target)}\n"
                  f"Администратор: {person(msg['from'])}\nПричина: {reason}\n"
                  f"Выдано: {stamp(now)} (Киев)")
        try:
            notice = self.send(chat, report)
            logged = forward(notice)
        except Failure:
            stage("неполный журнал")
            return self.send(chat, f"№{case} Отчёт не подтверждён. Проверьте журнал и наказание. Очистка отменена.")
        stage("записано", report=logged)
        failed = False
        for item in (src["message_id"], mid, notice):
            try:
                self.api("deleteMessage", chat_id=chat, message_id=item)
            except Failure:
                failed = True
        if failed:
            stage("проверить очистку")
            self.send(dest, f"№{case} Проверьте очистку. Некоторые сообщения могли быть уже удалены.")
        else:
            stage("готово")


def candidate(msg):
    raw = msg.get("text", "").strip().lower()
    if raw in ("ириска помощь", "!помощь", "ириска"):
        return True
    words = re.sub(r"^(?:ириска\s+|!)", "", raw).split(maxsplit=1)
    return bool(words and words[0] in (
        "номер", "журнал", "отключить", "мут", "бан", "варн", "предупреждение"))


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
                if "chat" not in msg or not candidate(msg):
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
                        bot.send(chat, "Ошибка Telegram. Проверьте журнал перед повтором.")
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
                updates = telegram("getUpdates", offset=offset, timeout=30, allowed_updates=["message"])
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
