"""Chat-specific roleplay commands for Iriska."""
import html
import languages
import re
import secrets
import time

# Aliases share an action and access level. The speaker's gender isn't inferred.
PUBLIC = {
    "дать пять": "🙌 Дай пять!",
    "записать на ноготочки": "💅 Запись на маникюр оформлена!",
    "испугать": "👻 Бу!",
    "извиниться": "🙏 Прости меня",
    "кусь|укусить|куснуть": "🐾 Кусь за бочок",
    "лизнуть|лизь|облизать": "🐶 Дружеский лизь в щёку",
    "обнять": "🤗 Крепко обнимаю",
    "отравить": "🧪 Подмешиваю зелье икоты",
    "поздравить": "🎉 Поздравляю!",
    "поцеловать": "😘 Посылаю воздушный поцелуй",
    "прижать": "🫂 Прижимаю к себе",
    "потрогать": "👉 Касаюсь плеча",
    "пожать руку": "🤝 Жму руку",
    "послать нахуй|послать наxуй": "🧭 Отправляю в далёкое путешествие",
    "похвалить": "🌟 Отличная работа!",
    "понюхать": "👃 Принюхиваюсь",
    "погладить": "🐱 Глажу по голове",
    "пригласить на чаёк|пригласить на чай": "🍵 Приглашаю на чай",
    "пнуть": "🥾 Даю шуточный пинок",
    "покормить": "🍰 Угощаю тортиком",
    "расстрелять": "🎊 Открываю огонь из хлопушек",
    "сжечь": "🔥 Испепеляю взглядом",
    "ущипнуть": "🦀 Щипаю за щёку",
    "уебать|уе6ать|ударить": "🥊 Наношу шуточный удар подушкой",
    "убить": "💘 Сражаю наповал",
    "шлёпнуть": "👏 Шлёпаю по ладошке",
    "повесить": "🏅 Вешаю медаль на шею",
    "уничтожить": "💥 Побеждаю одним взглядом",
}
ADULT = {
    "отдаться": "🌹 Предлагаю романтический вечер",
    "делать секс|секс|делать кекс": "🌙 Предлагаю уединиться",
    "трахнуть|выебать|вые6ать": "❤️‍🔥 Предлагаю страстное свидание",
    "отсосать": "💋 Предлагаю интимную ласку",
    "изнасиловать": "🎭 Предлагаю заранее обсудить границы взрослой сцены",
    "связать": "🪢 Предлагаю игру со связыванием по согласию",
    "заставить": "🎭 Предлагаю игру с ролями по согласию",
    "кастрировать": "✂️ Предлагаю сцену с чёрным юмором",
}

def normalize(s):
    return " ".join(s.lower().replace("ё", "е").split())

ACTIONS = {normalize(alias): (adult, phrase)
           for adult, group in [(False, PUBLIC), (True, ADULT)]
           for names, phrase in group.items() for alias in names.split("|")}

LOCAL = {}
for row in languages.PUBLIC:
    name, uk, en, uk_line, en_line = row.split("|")
    action = ACTIONS[normalize(name)]
    ACTIONS[uk] = ACTIONS[en] = action
    LOCAL[action[1]] = {"uk":uk_line,"en":en_line}
ACTIONS["дати п’ять"] = ACTIONS["дати п'ять"]

def language(raw):
    key = re.sub(r"^(?:(?:ириска|іриска|iriska),? |/|!\s*)", "", normalize(raw.split("\n")[0]))
    for row in languages.PUBLIC:
        _,uk,en,*_ = row.split("|")
        for name,lang in ((uk,"uk"),(en,"en")):
            if key==name or key.startswith(name+" "):
                return lang
    return "ru"

def parse_action(raw):
    first, _, note = raw.strip().partition("\n")
    key = re.sub(r"^(?:(?:ириска|іриска|iriska),? |/|!\s*)", "", normalize(first))
    name, _, target = key.rpartition(" ")
    if not re.fullmatch(r"@[a-z0-9_]{1,32}|[1-9][0-9]{0,15}", target):
        name, target = key, ""
    if name in ACTIONS:
        return (*ACTIONS[name], target, note.strip())

def link(user):
    label = user.get("first_name") or "@" + user.get("username", str(user["id"]))
    return f'<a href="tg://user?id={user["id"]}">{html.escape(label)}</a>'

def enabled(bot, chat):
    return bool(bot.db.execute("SELECT 1 FROM roleplay WHERE chat=? AND adult=1", (chat,)).fetchone())

def play(bot, msg, action):
    adult, phrase, target, note = action
    chat = msg["chat"]["id"]
    reply = msg.get("reply_to_message") or {}
    if not target:
        if not reply.get("from") or reply.get("sender_chat") or reply["chat"]["id"] != chat:
            return bot.send(chat, "Ответьте на сообщение участника или укажите @ник или ID после команды.")
        target = link(reply["from"])
    if adult and not enabled(bot, chat):
        return bot.send(chat, "🔒 РП-команды 18+ в этом чате отключены.")
    if target.isdecimal():
        member = bot.lookup(chat, int(target))
        if not member or member["status"] in ("left", "kicked") or member.get("is_member") is False:
            return bot.send(chat, languages.pick(bot.lang,"Не удалось подтвердить участие в чате по этому ID.",
                "Не вдалося підтвердити участь у чаті за цим ID.","Could not confirm membership by ID."))
        target = link(member["user"])
    emoji, line = phrase.split(" ", 1)
    line = LOCAL.get(phrase,{}).get(bot.lang,line)
    text = f'{emoji} {link(msg["from"])} → {target}\n{line}'
    if note:
        text += "\n💬 «" + html.escape(note[:500]) + "»"
    kwargs = {"message_thread_id": msg["message_thread_id"]} if msg.get("is_topic_message") else {}
    return bot.api("sendMessage", chat_id=chat, text=text, parse_mode="HTML",
                   link_preview_options={"is_disabled": True}, **kwargs)

def guide(bot, chat):
    names = [key.split("|")[0] for key in PUBLIC if not key.startswith(("послать", "уебать"))]
    names.append("ударить")
    text = "🎭 РП · Ответьте на сообщение или укажите @ник или ID. Реплика — со второй строки.\n"
    text += ", ".join(names) + "."
    if bot.lang != "ru":
        idx = 1 if bot.lang == "uk" else 2
        text = ("🎭 Відповідайте на повідомлення або додайте @нік чи ID.\n" if idx==1 else
                "🎭 Reply or add @username or ID.\n") + ", ".join(row.split("|")[idx] for row in languages.PUBLIC)
    if enabled(bot, chat):
        text += languages.pick(bot.lang,"\n🔞 Доступны взрослые сценарии по взаимному согласию.",
                               "\n🔞 Доступні дорослі сценарії за взаємною згодою.",
                               "\n🔞 Adult scenarios require mutual consent.")
    return bot.send(chat, text)

def panel(bot, chat, text, en):
    if en:
        label = "☑ Disable 18+ RP" if enabled(bot, chat) else "☐ Enable 18+ RP"
    else:
        label = "☑ Отключить РП 18+" if enabled(bot, chat) else "☐ Включить РП 18+"
    if bot.lang == "uk":
        label = "☑ Вимкнути РП 18+" if enabled(bot,chat) else "☐ Увімкнути РП 18+"
    op = "off" if label.startswith("☑") else "ask"
    return bot.api("sendMessage", chat_id=chat, text=text, reply_markup={
        "inline_keyboard": [[{"text": label, "callback_data": "rp:" + op}]]})

def callback(bot, msg):
    chat, uid = msg["chat"]["id"], msg["from"]["id"]
    def answer(text):
        return bot.api("answerCallbackQuery", callback_query_id=msg["query_id"], text=text)
    if bot.member(chat, uid)["status"] != "creator":
        return answer("Только владелец чата может менять эту настройку.")
    op = msg["operation"]
    if op == "ask" and not enabled(bot, chat):
        token = secrets.token_hex(10)
        with bot.db:
            bot.db.execute("INSERT OR REPLACE INTO roleplay VALUES(?,0,?,?,?)",
                           (chat, uid, token, int(time.time()) + 300))
        answer("Требуется подтверждение")
        return bot.api("sendMessage", chat_id=chat,
            text="⚠️ РП-команды 18+\nОтветы будут видны всему чату, в том числе детям. "
                 "Убедитесь, что всем участникам есть 18 лет. Играйте только по взаимному согласию. "
                 "Включить для этой группы?",
            reply_markup={"inline_keyboard": [[
                {"text": "Включить", "callback_data": "rp:on:" + token},
                {"text": "Отмена", "callback_data": "rp:cancel:" + token}]]})
    if op == "off":
        with bot.db:
            bot.db.execute("DELETE FROM roleplay WHERE chat=?", (chat,))
        result = "РП 18+ отключены."
    else:
        choice, _, token = op.partition(":")
        if choice not in ("on", "cancel") or not token:
            return answer("Откройте настройки заново.")
        with bot.db:
            changed = bot.db.execute(
                "UPDATE roleplay SET adult=?, token=NULL, expires=NULL WHERE chat=? AND owner=? AND token=? AND expires>?",
                (choice == "on", chat, uid, token, int(time.time()))).rowcount
        if not changed:
            return answer("Подтверждение устарело. Откройте настройки заново.")
        result = "РП 18+ включены." if choice == "on" else "Включение отменено."
    answer(result)
    return bot.api("editMessageText", chat_id=chat, message_id=msg["message_id"], text=result)
