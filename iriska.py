"""Ириска — модерация Telegram и отдельный журнал."""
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
    url = "https://api.telegram.org/bot" + os.environ["BOT_TOKEN"] + "/" + method
    req = urllib.request.Request(url, json.dumps(params).encode(),
                                 {"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=45) as response:
            data = json.load(response)
        if data.get("ok"):
            return data["result"]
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
            if self.db.execute("SELECT 1 FROM links WHERE chat=? OR dest=?", (dest, dest)).fetchone() or self.db.execute(
                    "SELECT 1 FROM links WHERE dest=?", (chat,)).fetchone():
                return self.send(chat, "Группа уже используется. Проверьте привязку.")
            self.send(dest, f"🍬 Журнал подключён к группе {chat}.")
            self.db.execute("INSERT OR REPLACE INTO links VALUES(?,?,?)", (chat, dest, uid))
            self.db.commit()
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


def main():
    if not os.getenv("BOT_TOKEN"):
        raise SystemExit("Задайте BOT_TOKEN.")
    bot = Bot(sqlite3.connect(os.getenv("IRISKA_DB", "iriska.sqlite3")))
    offset = 0
    while True:
        try:
            updates = telegram("getUpdates", offset=offset, timeout=30, allowed_updates=["message"])
        except Failure:
            print("Не удалось получить события Telegram.", flush=True)
            time.sleep(5)
            continue
        for update in updates:
            msg = update.get("message", {})
            try:
                bot.handle(msg)
            except Failure as exc:
                print("Ошибка Telegram:", exc, flush=True)
                try:
                    bot.send(msg["chat"]["id"], "Ошибка Telegram. Проверьте журнал перед повтором.")
                except Failure:
                    pass
            offset = update["update_id"] + 1


if __name__ == "__main__":
    main()
