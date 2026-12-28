"""Command vocabulary. Never translate arguments, nicknames or quoted text."""
import re

UK_HELP = """🍬 Іриска · Команди
Хто адмін? · Хто я · Налаштування · Захист
Відповідайте на повідомлення або додайте ID після команди.
Мут 2години флуд — заборонити писати на дві години
Зняти мут — повернути право писати
Попередження — попередити учасника
Попередження списком — активні попередження
Зняти попередження — скасувати останнє
Кік — виключити з можливістю повернутися
Бан спам — заблокувати за спам
Розбан 12345 — дозволити повернутися
РП — рольові дії · Допомога — ця довідка
Мова — вибрати мову відповідей · Підписка — доступ"""

LANGS = {"ru":"ru","русский":"ru","російська":"ru","russian":"ru",
         "uk":"uk","ua":"uk","украинский":"uk","українська":"uk","ukrainian":"uk",
         "en":"en","английский":"en","англійська":"en","english":"en"}
LANG_MENU = "🌐 Язык · Мова · Language\nЯзык русский   ·   Мова українська   ·   Language English"
WORDS = {
    "uk": {"допомога":"help", "хто я":"me", "хто адмін":"staff", "адміни":"staff",
           "налаштування":"settings", "розбан":"unban", "кік":"kick", "зняти мут":"unmute",
           "розмут":"unmute","зняти попередження":"unwarn","зняти варн":"unwarn",
           "попередження списком":"warns","варни":"warns","рольові дії":"rp",
           "захист":"guard","підписка":"plan","стікери":"stickers","доступ чату":"grant",
           "номер":"id","відключити журнал":"unlink","підключити журнал":"link"},
    "en": {"help":"help","admins":"staff","staff":"staff","who am i":"me","me":"me",
           "settings":"settings","kick":"kick","unmute":"unmute","unban":"unban",
           "unwarn":"unwarn","warns":"warns","rp":"rp","guard":"guard","plan":"plan",
           "stickers":"stickers","grant":"grant","id":"id","unlink":"unlink","link":"link"},
    "ru": {"защита":"guard","подписка":"plan","стикеры":"stickers","доступ чата":"grant",
           "антифлуд":"guard flood","антиспам":"guard spam","антирейд":"guard raid",
           "триггер":"guard trigger","правила защиты":"guard list"},
}
VERBS = {"mute":("мут","en"),"ban":("бан","en"),"warn":("варн","en"),
         "попередження":("варн","uk"),"заглушити":("мут","uk"),"заблокувати":("бан","uk")}
def extra(raw):
    prefix = re.match(r"^(?:[!/]\s*|(?:ириска|іриска|iriska),?\s+)",raw,re.I)
    body = raw[prefix.end():].strip() if prefix else raw
    key = " ".join(body.casefold().split()).removesuffix("?")
    head, _, arg = key.partition(" ")
    if head in ("язык","мова","language","lang"):
        if not arg:
            return "languages","ru"
        if arg in LANGS:
            return "lang", LANGS[arg]
    if head=="cancelplan":
        return key,"en"
    if key in ("paysupport","terms","start"):
        return key,"ru"
    for lang, names in WORDS.items():
        for name, code in names.items():
            if key != name and not key.startswith(name+" "):
                continue
            tail = key[len(name):].strip()
            if code in ("id","unlink","link"):
                if prefix and (not tail if code!="link" else re.fullmatch(r"-[0-9]{1,18}",tail)):
                    return "log:"+code+tail,lang
                continue
            if code.split()[0] in ("guard","grant","plan","stickers"):
                rest = body.split(maxsplit=len(name.split()))[len(name.split()):]
                return (code+" "+" ".join(rest)).strip(),lang
            if not tail:
                return code,lang
            if code in ("kick","unmute","unban","warns","unwarn") and re.fullmatch("[1-9][0-9]{0,15}",tail):
                return code+":"+tail,lang
    if head in VERBS:
        verb, lang = VERBS[head]
        return " ".join([verb,*body.split(maxsplit=1)[1:]]),lang
    if prefix and body.lower().startswith(("мут ","бан ","варн ")):
        return body,"ru"
    if raw.casefold() in ("іриска","iriska"):
        return "help","uk" if raw.startswith(("І","і")) else "en"

def pick(lang, ru, uk, en):
    return {"ru":ru, "uk":uk, "en":en}[lang]

# Canonical public action => (Ukrainian command, English command, localized lines).
PUBLIC = """
дать пять|дати п'ять|high five|Дай п’ять!|High five!
записать на ноготочки|записати на манікюр|manicure|Запис на манікюр готовий!|Manicure booked!
испугать|налякати|scare|Бу!|Boo!
извиниться|вибачитися|apologize|Пробач мені|I'm sorry
кусь|вкусити|bite|Кусь за бочок|A playful nibble
лизнуть|лизнути|lick|Лизь у щічку|A friendly lick on the cheek
обнять|обійняти|hug|Міцно обіймаю|A big hug
отравить|отруїти|poison|Додаю зілля гикавки|A little hiccup potion
поздравить|привітати|congratulate|Вітаю!|Congratulations!
поцеловать|поцілувати|kiss|Повітряний поцілунок|Blowing a kiss
прижать|пригорнути|cuddle|Пригортаю до себе|A warm cuddle
потрогать|торкнутися|touch|Торкаюся плеча|A tap on the shoulder
пожать руку|потиснути руку|shake hands|Тисну руку|A handshake
послать нахуй|відправити подалі|send away|Відправляю в далеку подорож|Off on a long journey
похвалить|похвалити|praise|Чудова робота!|Great job!
понюхать|понюхати|sniff|Принюхуюся|Sniff sniff
погладить|погладити|pat|Гладжу по голові|A gentle head pat
пригласить на чаёк|запросити на чай|invite to tea|Запрошую на чай|Tea together?
пнуть|штовхнути|nudge|Легенько штовхаю|A playful nudge
покормить|нагодувати|feed|Пригощаю тортиком|Have some cake!
расстрелять|розстріляти|confetti|Влаштовую салют із конфеті|Confetti shower!
сжечь|спалити|burn|Спопеляю поглядом|A fiery look
ущипнуть|ущипнути|pinch|Щипаю за щічку|A cheek pinch
уебать|вдарити|pillow fight|Жартома б’ю подушкою|Pillow fight!
убить|вбити|slay|Вражаю наповал|Absolutely stunning!
шлёпнуть|ляснути|slap|Ляскаю по долоні|A playful palm slap
повесить|повісити|award|Вішаю медаль на шию|A medal for you!
уничтожить|знищити|destroy|Перемагаю одним поглядом|One look wins it!
""".strip().splitlines()
