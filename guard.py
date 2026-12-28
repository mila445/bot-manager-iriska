"""Per-group policy, bounded counters and single-use review cards."""
import hashlib
import json
import re
import secrets
import time
import unicodedata

import plans

from languages import pick

SCHEMA = """
CREATE TABLE IF NOT EXISTS policies(chat INTEGER PRIMARY KEY, body TEXT);
CREATE TABLE IF NOT EXISTS activity(chat INTEGER, uid INTEGER, mid INTEGER, ts INTEGER,
 kind TEXT, fingerprint BLOB, PRIMARY KEY(chat,uid,mid,kind));
CREATE INDEX IF NOT EXISTS activity_by_user ON activity(chat,uid,kind,ts);
CREATE INDEX IF NOT EXISTS activity_by_content ON activity(chat,kind,fingerprint,ts);
CREATE INDEX IF NOT EXISTS recent_activity ON activity(chat,kind,ts);
CREATE INDEX IF NOT EXISTS activity_age ON activity(ts);
CREATE TABLE IF NOT EXISTS reviews(token TEXT PRIMARY KEY, chat INTEGER, mid INTEGER,
 uid INTEGER, dest INTEGER, card INTEGER, ts INTEGER, reason TEXT, state TEXT, actor INTEGER,
 UNIQUE(chat,mid));
CREATE INDEX IF NOT EXISTS recent_reviews ON reviews(chat,uid,ts);
"""
WORDS = {}
for row in """
flood флуд антифлуд
spam спам антиспам
raid рейд антирейд
trigger триггер тригер
word слово
phrase фраза
part часть частина
exact точно повністю
off выкл вимк
review проверка перевірка
warn варн попередження
mute мут
delete удалить видалити
kick кик кік
ban бан
reply ответ відповідь
list список перелік
remove убрать прибрати
room группа група
channels каналы канали
except исключить виняток
include вернуть повернути
test тест
""".strip().splitlines():
    key,*aliases = row.split()
    for alias in [key,*aliases]:
        WORDS[alias] = key

def norm(value):
    text = unicodedata.normalize("NFKC", value).casefold().replace("ё","е")
    return " ".join(text.split())

def skeleton(value):
    return "".join(c for c in value.translate(str.maketrans("aceopxyikm","асеорхуікм"))
                   if unicodedata.category(c) != "Cf")

def matches(text, mode, value):
    if mode == "exact":
        return text == value
    if mode == "part":
        return value in text
    return re.search(r"(?<!\w)"+re.escape(value)+r"(?!\w)", text) is not None

def near_word(text,word):
    """One insertion, deletion, substitution or transposition. Review only."""
    if len(word)<6 or abs(len(text)-len(word))>1:
        return False
    if len(text)<len(word):
        text,word = word,text
    i = next((i for i,(a,b) in enumerate(zip(text,word)) if a!=b), len(word))
    if len(text)!=len(word):
        return text[i+1:]==word[i:]
    return text[i+1:]==word[i+1:] or (text[i:i+2]==word[i:i+2][::-1] and text[i+2:]==word[i+2:])

def trigger(msg, rules, lang="ru"):
    text = norm(msg.get("text") or msg.get("caption",""))
    if not text:
        return
    suspect = bool(msg.get("forward_origin") or msg.get("quote")
                   or re.search('[«»“”"<>]',text) or any(
                       e.get("type") in ("blockquote","expandable_blockquote","pre","code")
                       for e in msg.get("entities",[]) + msg.get("caption_entities",[])))
    label = pick(lang,"Триггер №","Тригер №","Trigger #")
    fuzzy = None
    reduced = skeleton(text)
    tokens = re.findall(r"\w+",reduced)
    for i,(mode,word,action) in enumerate(rules,1):
        exact = matches(text,mode,word)
        if exact or matches(reduced,mode,skeleton(word)):
            certain = exact and not suspect and mode != "part"
            return f"{label}{i} · {display(lang,mode)}", action if certain else "review"

        target = skeleton(word)
        if mode!="part" and (near_word(reduced,target) or (
                mode=="word" and len(target)>=6 and any(near_word(t,target) for t in tokens))):
            fuzzy = (f"{label}{i} · "+pick(lang,"опечатка?","описка?","typo?"), "review")
    return fuzzy

def load(db, chat):
    row = db.execute("SELECT body FROM policies WHERE chat=?", (chat,)).fetchone()
    return json.loads(row[0]) if row else {}

def number(value, low, high):
    if not re.fullmatch("[0-9]{1,16}",value) or not low <= int(value) <= high:
        raise ValueError
    return int(value)

def key(value):
    return WORDS.get(value.casefold(),value.casefold())

def action_spec(arg):
    parts = arg.split(maxsplit=1)
    kind = key(parts[0]) if parts else "review"
    if kind == "reply" and len(parts)==2 and len(parts[1]) <= 400:
        return "reply "+parts[1]
    if kind == "mute":
        return "mute "+str(number(parts[1] if len(parts)>1 else "5",1,525600))
    if kind in ("warn","review","delete","kick","ban") and len(parts)<=1:
        return kind
    raise ValueError

def display(lang,name):
    labels = {
        "channels":("Канал","Канал","Channel"),
        "filters":("по фильтрам","за фільтрами","per filter"),
        "word":("слово","слово","word"), "phrase":("фраза","фраза","phrase"),
        "exact":("точно","повністю","exact"), "part":("часть","частина","part"),
        "flood":("Антифлуд","Антифлуд","Flood"),
        "spam":("Антиспам","Антиспам","Spam"),
        "raid":("Антирейд","Антирейд","Raid"),
        "review":("проверка","перевірка","review"),
        "warn":("варн","попередження","warn"),
        "mute":("мут","мут","mute"),
        "delete":("удалить","видалити","delete"),
        "ban":("бан","бан","ban"), "kick":("кик","кік","kick"),
        "reply":("ответ","відповідь","reply"),
        "skip":("пропустить","пропустити","skip"),
    }
    key,_,tail = name.partition(" ")
    return pick(lang,*labels.get(key,(key,key,key))) + (" "+tail if key=="mute" else "")

def panel(lang,config):
    lines = [pick(lang,"🛡 Защита группы","🛡 Захист групи","🛡 Group protection"),
             pick(lang,"Количество / секунды → действие","Кількість / секунди → дія","Count / seconds → action"),""]
    for name in ("flood","spam","raid"):
        spec = config.get(name)
        value = (f"{spec[0]} / {spec[1]} → {display(lang,spec[2])}" if spec else
                 pick(lang,"выкл","вимк","off"))
        lines.append(display(lang,name)+" · "+value)
    lines.append(pick(lang,"Каналы","Канали","Channels")+" · "+
                 display(lang,config.get("channels","filters")))
    lines.extend(["",pick(lang,"🔎 Триггеры","🔎 Тригери","🔎 Triggers")+f" · {len(config.get('rules',[]))}/20",
                  pick(lang,"Исключения","Винятки","Exemptions")+f" · {len(config.get('except',[]))}"])
    lines.append(pick(lang,"Группа проверки","Група перевірки","Review room")+" · "+
                 (str(config["room"]) if config.get("room") else pick(lang,"журнал","журнал","log")))
    return "\n".join(lines)

def dashboard(bot,chat,config,kind=None,notice=""):
    lang = bot.lang
    def button(text,op):
        return {"text":text,"callback_data":"policy:"+op}
    text = notice+panel(lang,config)
    if kind in ("flood","spam","raid"):
        preset = {"flood":"4 1","spam":"3 15","raid":"8 20"}[kind]
        text += "\n\n"+pick(lang,"Пример своей настройки","Приклад налаштування","Custom example")
        text += "\n"+pick(lang,"Защита ","Захист ","Guard ")+display(lang,kind)+" "+preset+" "+display(lang,"review")
        if kind!="raid":
            text += "\n"+pick(lang,"Вместо проверки можно указать «мут 5» или «варн».",
                "Замість перевірки можна вказати «мут 5» або «попередження».","Replace review with mute 5 or warn.")
        rows = [[button("✓ "+preset.replace(" "," / ")+" · "+display(lang,"review"),kind+":on"),
                 button(pick(lang,"Отключить","Вимкнути","Turn off"),kind+":off")]]
    elif kind=="rules":
        text += pick(lang,
            "\n\nТриггер фраза | лёгкий доход | проверка\nЗащита тест лёгкий доход\nЗащита убрать 1",
            "\n\nЗахист тригер фраза | легкі гроші | перевірка\nЗахист тест легкі гроші\nЗахист прибрати 1",
            "\n\nGuard trigger phrase | easy money | review\nGuard test easy money\nGuard remove 1")
        rows = []
    else:
        rows = [[button(display(lang,k),k) for k in ("flood","spam")],
                [button(display(lang,"raid"),"raid"),button(pick(lang,"🔎 Фразы","🔎 Фрази","🔎 Phrases"),"rules")]]
    if kind:
        rows.append([button(pick(lang,"‹ Назад","‹ Назад","‹ Back"),"home")])
    return bot.api("sendMessage",chat_id=chat,text=text,reply_markup={"inline_keyboard":rows})

def menu(bot,msg):
    chat,uid = msg["chat"]["id"],msg["from"]["id"]
    if msg["chat"]["type"]!="supergroup" or bot.member(chat,uid)["status"]!="creator":
        return bot.api("answerCallbackQuery",callback_query_id=msg["query_id"],
                       text=pick(bot.lang,"Только владелец","Лише власник","Owner only"))
    bot.api("answerCallbackQuery",callback_query_id=msg["query_id"])
    _,kind,*change = msg["operation"].split(":")
    if change:
        value = {"flood":"4 1","spam":"3 15","raid":"8 20"}[kind] if change==["on"] else "off"
        return configure(bot,msg,f"guard {kind} {value}")
    return dashboard(bot,chat,load(bot.db,chat),kind)

def configure(bot, msg, command):
    chat, owner = msg["chat"]["id"], msg["from"]["id"]
    if bot.member(chat,owner)["status"] != "creator":
        return
    db,lang = bot.db,bot.lang
    if not db.execute("SELECT 1 FROM links WHERE chat=? AND owner=?",(chat,owner)).fetchone():
        return bot.send(chat,pick(lang,"Сначала подключите журнал · Ириска настройки",
            "Спершу підключіть журнал · Налаштування","Connect a log first · /settings"))
    config = load(db,chat)
    args = command.split(maxsplit=2)
    if len(args)<2:
        return dashboard(bot,chat,config)
    kind = key(args[1])
    tail = args[2] if len(args)>2 else ""
    rules = config.setdefault("rules",[])
    try:
        if kind=="list":
            return bot.send(chat,"\n".join(f"{i}. {m} · {w} → {a[:24]}" for i,(m,w,a) in enumerate(rules,1)) or "—")
        if kind=="test":
            result = trigger({"text":tail},rules,lang)
            return bot.send(chat,"🔎 "+(" → ".join(result) if result else "—"))
        if kind in ("flood","spam","raid"):
            if key(tail)=="off":
                config.pop(kind,None)
            else:
                count,window,*rest = tail.split(maxsplit=2)
                spec = action_spec(rest[0] if rest else "")
                if kind=="raid" and spec!="review":
                    raise ValueError
                config[kind] = [number(count,2,500),number(window,1,300),spec]
        elif kind=="trigger":
            mode,word,*rest = [v.strip() for v in tail.split("|",2)]
            mode,word = key(mode),norm(word)
            if (not skeleton(word).strip() or len(word)>60 or len(rules)>=20 or
                    mode not in ("word","phrase","part","exact") or
                    mode=="word" and " " in word or any(r[:2]==[mode,word] for r in rules)):
                raise ValueError
            rules.append([mode,word,action_spec(rest[0] if rest else "")])
        elif kind=="remove":
            rules.pop(number(tail,1,len(rules))-1)
        elif kind in ("except","include"):
            uid = number(tail,1,2**52-1)
            exempt = set(config.get("except",[]))
            (exempt.add if kind=="except" else exempt.discard)(uid)
            if len(exempt)>200:
                raise ValueError
            config["except"] = sorted(exempt)
        elif kind=="channels":
            if key(tail)=="off":
                config.pop("channels",None)
            elif key(tail) in ("ban","delete"):
                config["channels"] = key(tail)
            else:
                raise ValueError
        elif kind=="room":
            if key(tail)=="off":
                config.pop("room",None)
            elif re.fullmatch(r"-[0-9]{1,16}",tail) and bot.valid(chat,int(tail),owner):
                config["room"] = int(tail)
            else:
                raise ValueError
        else:
            raise ValueError
    except ValueError:
        return bot.send(chat,"⚠️ "+pick(lang,"Проверьте формат","Перевірте формат","Check syntax")+"\n"+panel(lang,config))
    config["owner"] = owner
    config.setdefault("lang","ru")
    if kind=="room" or db.execute("SELECT 1 FROM languages WHERE uid=?",(owner,)).fetchone():
        config["lang"] = lang
    with db:
        db.execute("DELETE FROM activity WHERE chat=?", (chat,))
        if rules or any(k in config for k in ("spam","flood","raid","room","except","channels")):
            db.execute("INSERT OR REPLACE INTO policies VALUES(?,?)",(chat,json.dumps(config)))
        else:
            db.execute("DELETE FROM policies WHERE chat=?",(chat,))
    return dashboard(bot,chat,config,notice="✅ ")

def migrate_room(db,old,new):
    # The room ID lives inside the per-group JSON. Preserve all unrelated rules.
    for chat,body in db.execute("SELECT chat,body FROM policies").fetchall():
        cfg = json.loads(body)
        if cfg.get("room")==old:
            cfg["room"] = new
            db.execute("UPDATE policies SET body=? WHERE chat=?",(json.dumps(cfg),chat))
    db.execute("UPDATE reviews SET state='closed' WHERE dest=? AND state IN ('open','confirm')",(old,))

def join_message(item):
    change = item["chat_member"]
    def present(member):
        return member["status"] in ("member","administrator","creator") or (
            member["status"]=="restricted" and member.get("is_member"))
    new = change["new_chat_member"]
    if present(change["old_chat_member"]) or not present(new) or new["user"]["is_bot"]:
        return
    # No corresponding Telegram message exists. Keep synthetic IDs negative.
    return {"chat":change["chat"],"from":new["user"],"date":change["date"],
            "message_id":-1-item["update_id"],"new_chat_members":[new["user"]]}

def event(db, chat, uid, mid, ts, kind, fingerprint=b""):
    return db.execute("INSERT OR IGNORE INTO activity VALUES(?,?,?,?,?,?)",
                      (chat,uid,mid,ts,kind,fingerprint)).rowcount

def detect(db,msg,cfg):
    chat,mid = msg["chat"]["id"],msg["message_id"]
    uid = (msg.get("sender_chat") or msg["from"])["id"]
    ts = msg.get("date",int(time.time()))
    lang = cfg.get("lang","ru")
    joins = [u["id"] for u in msg.get("new_chat_members",[]) if not u.get("is_bot")]
    if not joins and not any(k in msg for k in (
            "text","caption","photo","sticker","document","video","animation","voice",
            "video_note","audio","contact","poll","location","dice","venue","story")):
        return
    body = norm(msg.get("text") or msg.get("caption",""))
    media = msg.get("sticker") or msg.get("document") or msg.get("video") or (msg.get("photo") or [{}])[-1]
    body = body or media.get("file_unique_id","")
    comparable = re.sub(r"[^\w]+","",skeleton(body))
    comparable = re.sub(r"\d+","#",comparable)
    approx = hashlib.blake2s(comparable.encode(),digest_size=16).digest()
    fp = hashlib.blake2s(body.encode(),digest_size=16).digest()
    with db:
        if joins and "raid" in cfg:
            for user in joins:
                event(db,chat,user,mid,ts,"join")
            count,window,_ = cfg["raid"]
            total = db.execute("SELECT count(distinct uid) FROM activity WHERE chat=? AND kind='join' AND ts>? AND ts<=?",
                               (chat,ts-window,ts)).fetchone()[0]
            if total>=count:
                return 0,pick(lang,f"Рейд? Вступили за {window} с · {total}",
                    f"Рейд? Приєдналися за {window} с · {total}",f"Raid? {total} joins in {window} s"),"review"
        if msg.get("new_chat_members") or uid in cfg.get("except",[]):
            return
        # Telegram splits a single album into multiple updates. Count it once,
        # still checking each caption, and never auto-punish the album.
        if msg.get("media_group_id"):
            album = hashlib.blake2s(msg["media_group_id"].encode(),digest_size=16).digest()
            if db.execute("""SELECT 1 FROM activity WHERE chat=? AND uid=? AND kind='album'
                    AND fingerprint=?""",(chat,uid,album)).fetchone():
                hit = trigger(msg,cfg.get("rules",[]),lang)
                return (uid,*hit,[mid]) if hit else None
            event(db,chat,uid,mid,ts,"album",album)
        if not event(db,chat,uid,mid,ts,"msg",fp):
            return
        if len(comparable)>=8 and "spam" in cfg:
            event(db,chat,uid,mid,ts,"near",approx)
        hit = trigger(msg,cfg.get("rules",[]),lang)
        if hit:
            return uid,*hit,[mid]
        if "raid" in cfg and len(body)>=8:
            count,window,_ = cfg["raid"]
            n = db.execute("""SELECT count(distinct uid) FROM activity WHERE chat=? AND kind='msg'
                AND ts>? AND ts<=? AND fingerprint=?""",(chat,ts-window,ts,fp)).fetchone()[0]
            if n>=count:
                return 0,pick(lang,f"Рейд? Одинаковый текст от {n} аккаунтов",
                    f"Рейд? Однаковий текст від {n} акаунтів",f"Raid? Identical text from {n} accounts"),"review"
        for kind in ("spam","flood"):
            if kind not in cfg or kind=="spam" and not body:
                continue
            count,window,action = cfg[kind]
            n = db.execute("""SELECT count(*) FROM activity WHERE chat=? AND kind='msg' AND uid=?
                AND ts>? AND ts<=? AND (?='flood' OR fingerprint=?)""",(chat,uid,ts-window,ts,kind,fp)).fetchone()[0]
            if kind=="spam" and n<count and len(comparable)>=8:
                similar = db.execute("""SELECT count(*) FROM activity WHERE chat=? AND uid=? AND kind='near'
                    AND ts>? AND ts<=? AND fingerprint=?""",(chat,uid,ts-window,ts,approx)).fetchone()[0]
                if similar>=count:
                    return uid,pick(lang,f"Спам? {similar} похожих сообщений за {window} с",
                        f"Спам? {similar} схожих повідомлень за {window} с",
                        f"Spam? {similar} similar messages in {window} s"),"review"
            if n>=count:
                if (msg.get("forward_origin") or msg.get("media_group_id") or msg.get("quote")
                        or msg.get("reply_to_message") or msg.get("via_bot")):
                    action="review"
                series = [r[0] for r in db.execute("""SELECT m.mid FROM activity m
                    WHERE m.chat=? AND m.uid=? AND m.kind='msg' AND m.ts>? AND m.ts<=?
                    AND (?='flood' OR m.fingerprint=?) AND NOT EXISTS (
                        SELECT 1 FROM activity d WHERE d.chat=m.chat AND d.uid=m.uid
                        AND d.mid=m.mid AND d.kind='deleted') ORDER BY m.mid""",
                    (chat,uid,ts-window,ts,kind,fp))]
                return uid,f"{display(lang,kind)} · {n} / {window} "+pick(lang,"с","с","s"),action,series

def destination(bot,chat,cfg):
    owner = cfg.get("owner")
    row = bot.db.execute("SELECT dest FROM links WHERE chat=? AND owner=?",(chat,owner)).fetchone()
    if not row:
        return
    room = cfg.get("room") or row[0]
    if room and bot.valid(chat,room,owner):
        return room

def erase(bot,chat,uid,ids):
    for start in range(0,len(ids),100):
        batch = ids[start:start+100]
        if len(batch)==1:
            bot.api("deleteMessage",chat_id=chat,message_id=batch[0])
        else:
            bot.api("deleteMessages",chat_id=chat,message_ids=batch)
        with bot.db:
            for mid in batch:
                event(bot.db,chat,uid,mid,int(time.time()),"deleted")

def inspect(bot,msg):
    db = bot.db
    chat,mid = msg["chat"]["id"],msg["message_id"]
    cfg = load(db,chat)
    if not (cfg.get("rules") or any(k in cfg for k in ("spam","flood","raid","channels"))):
        return False
    sender = msg.get("sender_chat")
    if sender:
        if (sender.get("type")!="channel" or sender["id"]>=0 or sender["id"]==chat
                or msg.get("is_automatic_forward")):
            return False
        info = bot.api("getChat",chat_id=chat)
        if info.get("linked_chat_id")==sender["id"]:
            return False
    if sender and cfg.get("channels"):
        with db:
            if not event(db,chat,sender["id"],mid,msg.get("date",int(time.time())),"channel"):
                return False
        hit = (sender["id"],display(cfg.get("lang","ru"),"channels"),cfg["channels"],[mid])
    else:
        hit = detect(db,msg,cfg)
    if not hit:
        return False
    uid,reason,action,*groups = hit
    series = groups[0] if groups else [mid]
    if uid<0 and action.split()[0] in ("warn","mute","kick"):
        action = "delete"
    now = int(time.time())
    if now-msg.get("date",now)>300:
        return False
    quiet = db.execute("SELECT 1 FROM reviews WHERE chat=? AND uid=? AND ts>?",(chat,uid,now-30)).fetchone()
    cleanup = action.split()[0] in ("delete","mute") or (uid<0 and action=="ban")
    if quiet and not cleanup:
        return False
    if uid>0:
        member = bot.member(chat,uid)
        if member["status"]!="member" and not (quiet and member["status"]=="restricted" and member.get("is_member")):
            return False
    dest = destination(bot,chat,cfg)
    if not dest:
        return False
    if quiet:
        erase(bot,chat,uid,series)
        return True
    token = secrets.token_hex(12)
    with db:
        if not db.execute("INSERT OR IGNORE INTO reviews VALUES(?,?,?,?,?,NULL,?,?,?,NULL)",
                          (token,chat,mid,uid,dest,now,reason,"sending")).rowcount:
            return False
    evidence = None
    if uid and not msg.get("has_protected_content") and not msg["chat"].get("has_protected_content"):
        evidence = bot.api("forwardMessage",chat_id=dest,from_chat_id=chat,message_id=mid)["message_id"]
    elif uid:
        action = "review"
    if int(time.time()) - msg.get("date",now)>300:
        action = "review"
    if action!="review":
        try:
            apply(bot,token,chat,uid,mid,dest,reason,action,0,series)
        except Exception:
            with db:
                db.execute("UPDATE reviews SET state='check' WHERE token=? AND state='sending'",(token,))
            bot.send(dest,f"⚠️ Проверьте действие вручную · {chat} · {uid} · #{mid}")
            raise
        return True
    lang = cfg.get("lang","ru")
    choices = [("✓ "+display(lang,"skip"),"skip")]
    if uid<0:
        choices += [(display(lang,"delete"),"delete"),(display(lang,"ban")+"…","ask")]
    elif uid:
        choices += [("⚠ "+display(lang,"warn"),"warn"),("🔇 5 min","mute"),
                    (display(lang,"delete"),"delete"),(display(lang,"kick"),"kick"),(display(lang,"ban")+"…","ask")]
    buttons = [{"text":name,"callback_data":f"review:{token}:{op}"} for name,op in choices]
    title = pick(lang,"🔎 На проверку","🔎 На перевірку","🔎 Review")+f" · {chat}\n{reason}\n"
    if uid:
        title += f"ID {uid} · #{mid}\n"
    if mid>0 and str(chat).startswith("-100"):
        title += f"https://t.me/c/{str(chat)[4:]}/{mid}\n"
    params = {"reply_parameters":{"message_id":evidence,"allow_sending_without_reply":True}} if evidence else {}
    card = bot.api("sendMessage",chat_id=dest,**params,text=title+pick(lang,"Автоматических санкций нет.","Автоматичних санкцій немає.","No automatic action."),
        link_preview_options={"is_disabled":True},reply_markup={"inline_keyboard":[buttons[i:i+3] for i in range(0,len(buttons),3)]})["message_id"]
    with db:
        db.execute("UPDATE reviews SET card=?,state='open' WHERE token=?",(card,token))
    return False

def apply(bot,token,chat,uid,mid,dest,reason,action,actor,series=None):
    db = bot.db
    kind = action.split()[0]
    log = None
    if kind in ("warn","mute","ban","kick","delete"):
        cfg = load(db,chat)
        row = db.execute("SELECT dest FROM links WHERE chat=? AND owner=?",(chat,cfg.get("owner"))).fetchone()
        if not row:
            raise ValueError("missing log")
        if row[0]!=dest:
            log = row[0]
            if not bot.valid(chat,log,cfg["owner"]):
                raise ValueError("invalid log")
            # Preserve the evidence in the audit log before any destructive call.
            bot.api("forwardMessage",chat_id=log,from_chat_id=chat,message_id=mid)
    if kind=="warn":
        with db:
            case = db.execute("INSERT INTO cases(chat,msg,dest,stage) VALUES(?,?,?,?)",
                              (chat,-mid,dest,"варн")).lastrowid
            db.execute("INSERT INTO warnings VALUES(?,?,?,?)",(case,chat,uid,reason))
        lang = load(db,chat).get("lang","ru")
        bot.send(chat,"⚠️ "+pick(lang,"Предупреждение","Попередження","Warning")+f" · ID {uid} · {reason}")
    elif kind=="mute":
        minutes = int(action.split()[1]) if " " in action else 5
        bot.api("restrictChatMember",chat_id=chat,user_id=uid,permissions={"can_send_messages":False},
                until_date=int(time.time())+60*minutes)
        if series is not None:
            erase(bot,chat,uid,series)
    elif kind=="delete":
        erase(bot,chat,uid,series or [mid])
    elif kind=="ban" and uid<0:
        bot.api("banChatSenderChat",chat_id=chat,sender_chat_id=uid)
        erase(bot,chat,uid,series or [mid])
    elif kind=="ban":
        bot.api("banChatMember",chat_id=chat,user_id=uid)
    elif kind=="kick":
        bot.api("unbanChatMember",chat_id=chat,user_id=uid,only_if_banned=False)
    elif kind=="reply":
        bot.send(chat,action.split(maxsplit=1)[1])
    elif kind!="skip":
        raise ValueError
    with db:
        db.execute("UPDATE reviews SET state=?,actor=? WHERE token=?",(kind,actor,token))
    lang = load(db,chat).get("lang","ru")
    label = display(lang,"mute 5" if action=="mute" else action)
    report = f"✅ {reason} · {label}\n{chat} · ID {uid} · #{mid}\n"
    report += pick(lang,"Решение","Рішення","Decision")+f" · {actor or 'Iriska'}"
    if log is not None:
        bot.send(log,report)
    if actor:
        bot.api("editMessageText",chat_id=dest,message_id=db.execute(
            "SELECT card FROM reviews WHERE token=?",(token,)).fetchone()[0],text=report,reply_markup={"inline_keyboard":[]})
    else:
        bot.send(dest,report)

def callback(bot,msg):
    db = bot.db
    _,token,op = msg["operation"].split(":")
    dest,actor = msg["chat"]["id"],msg["from"]["id"]
    def answer(text):
        translations = {
            "Уже рассмотрено или срок истёк.":("Вже розглянуто або час вийшов.","Resolved or expired."),
            "Недостаточно прав.":("Недостатньо прав.","Insufficient permissions."),
            "Проверьте привязку.":("Перевірте прив’язку.","Check the link."),
            "Статус участника изменился.":("Статус учасника змінився.","Member status changed."),
            "Требуется подтверждение.":("Потрібне підтвердження.","Confirmation required."),
            "Готово.":("Готово.","Done."),
        }
        text = pick(bot.lang,text,*translations.get(text,(text,text)))
        bot.api("answerCallbackQuery",callback_query_id=msg["query_id"],text=text)
    row = db.execute("""SELECT chat,uid,mid,reason,state,actor FROM reviews WHERE token=? AND dest=?
        AND card=? AND ts>? AND state IN ('open','confirm')""",(token,dest,msg["message_id"],time.time()-86400)).fetchone()
    if not row:
        return answer("Уже рассмотрено или срок истёк.")
    chat,uid,mid,reason,state,prior = row
    cfg = load(db,chat)
    if not plans.allowed(db,chat) or destination(bot,chat,cfg)!=dest or (uid==0 and op!="skip"):
        return answer("Проверьте привязку.")
    admin = bot.member(chat,actor)
    if uid<0 and op in ("ask","ban") and admin["status"]!="creator" and not admin.get("can_delete_messages"):
        return answer("Недостаточно прав.")
    permission = "can_delete_messages" if op=="delete" else "can_restrict_members"
    if admin["status"]!="creator" and not (admin["status"]=="administrator" and admin.get(permission)):
        return answer("Недостаточно прав.")
    if op not in ("skip","warn","mute","delete","kick","ask","ban"):
        return answer("Неизвестная команда.")
    if uid<0 and op!="skip":
        if op not in ("delete","ask","ban") or bot.api("getChat",chat_id=chat).get("linked_chat_id")==uid:
            return answer("Недостаточно прав.")
    if uid>0 and op!="skip" and (uid in cfg.get("except",[]) or bot.member(chat,uid)["status"]!="member"):
        return answer("Статус участника изменился.")
    if op=="ask" and state!="open":
        return answer("Уже ожидает подтверждения.")
    if op=="ban" and (state!="confirm" or prior!=actor):
        return answer("Сначала подтвердите решение.")
    with db:
        changed = db.execute("UPDATE reviews SET state=?,actor=? WHERE token=? AND state=? AND actor IS ?",
            ("confirm" if op=="ask" else "processing",actor,token,state,prior)).rowcount
    if not changed:
        return answer("Решение уже принято.")
    if op=="ask":
        answer("Требуется подтверждение.")
        return bot.api("editMessageText",chat_id=dest,message_id=msg["message_id"],
            text=pick(bot.lang,f"🚫 Заблокировать ID {uid} навсегда?",f"🚫 Заблокувати ID {uid} назавжди?",
                      f"🚫 Permanently ban ID {uid}?")+f"\n{reason} · {chat} · {mid}",
            reply_markup={"inline_keyboard":[[{"text":label,"callback_data":f"review:{token}:{cmd}"}
                for label,cmd in ((display(bot.lang,"ban"),"ban"),(display(bot.lang,"skip"),"skip"))]]})
    try:
        apply(bot,token,chat,uid,mid,dest,reason,op,actor)
    except Exception:
        with db:
            db.execute("UPDATE reviews SET state='check' WHERE token=? AND state='processing'",(token,))
        bot.send(dest,f"⚠️ Проверьте действие вручную · {chat} · {uid} · {op}. Повтор отключён.")
        raise
    answer("Готово.")
