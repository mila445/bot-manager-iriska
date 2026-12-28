"""One global sticker per canonical RP action, editable only in the owner's DM."""
import os
import time
import roleplay

SCHEMA = """
CREATE TABLE IF NOT EXISTS stickers(name TEXT PRIMARY KEY,file_id TEXT);
CREATE TABLE IF NOT EXISTS sticker_edit(uid INTEGER PRIMARY KEY,name TEXT,expires INTEGER);
"""
NAMES = {phrase:name.split("|")[0] for group in (roleplay.PUBLIC,roleplay.ADULT)
         for name,phrase in group.items()}

def owner(msg):
    actor = msg.get("from",{})
    return (msg["chat"]["type"]=="private" and msg["chat"]["id"]==actor.get("id")
            and str(actor.get("id"))==os.getenv("IRISKA_OWNER_ID","").strip()
            and not msg.get("via_bot") and not msg.get("forward_origin") and not actor.get("is_bot"))

def label(name):
    return {"уебать":"ударить","послать нахуй":"послать подальше"}.get(name,name)

def manage(bot,msg,cmd):
    if not owner(msg):
        return
    chat = msg["chat"]["id"]
    db = bot.db
    if msg.get("query_id"):
        bot.api("answerCallbackQuery",callback_query_id=msg["query_id"])
    if "sticker" in msg:
        with db:
            row = db.execute("DELETE FROM sticker_edit WHERE uid=? AND expires>? RETURNING name",
                             (chat,time.time())).fetchone()
            if not row:
                return bot.send(chat,"Сначала выберите команду · Стикеры")
            db.execute("INSERT OR REPLACE INTO stickers VALUES(?,?)",(row[0],msg["sticker"]["file_id"]))
        return bot.send(chat,f"✅ {label(row[0])} · стикер обновлён во всех группах.")
    names = list(NAMES.values())
    if cmd=="stickers" or cmd=="st:menu":
        with db:
            db.execute("DELETE FROM sticker_edit WHERE uid=?",(chat,))
        saved = {r[0] for r in db.execute("SELECT name FROM stickers")}
        buttons = [{"text":("✓ " if name in saved else "")+label(name),"callback_data":f"st:pick:{i}"}
                   for i,name in enumerate(names)]
        return bot.api("sendMessage",chat_id=chat,text="🍬 Стикеры · все группы\nВыберите действие. Галочка означает, что стикер уже есть.",
                       reply_markup={"inline_keyboard":[buttons[i:i+2] for i in range(0,len(buttons),2)]})
    if cmd.startswith("st:"):
        _,op,idx = cmd.split(":")
        if not idx.isdigit() or int(idx)>=len(names):
            return
        name = names[int(idx)]
        if op=="del":
            with db:
                db.execute("DELETE FROM stickers WHERE name=?",(name,))
                db.execute("DELETE FROM sticker_edit WHERE uid=?",(chat,))
            return bot.send(chat,"✅ "+label(name)+" · остался только текст.")
    else:
        entry = roleplay.ACTIONS.get(roleplay.normalize(cmd.split(maxsplit=1)[1]))
        if not entry:
            return bot.send(chat,"Откройте «Стикеры» и выберите команду.")
        name = NAMES[entry[1]]
        idx = names.index(name)
    with db:
        db.execute("INSERT OR REPLACE INTO sticker_edit VALUES(?,?,?)",(chat,name,int(time.time())+300))
    existing = db.execute("SELECT file_id FROM stickers WHERE name=?",(name,)).fetchone()
    if existing:
        bot.api("sendSticker",chat_id=chat,sticker=existing[0])
    return bot.api("sendMessage",chat_id=chat,text=f"🍬 {label(name)} · все группы\nОтправьте новый стикер в течение 5 минут.",
        reply_markup={"inline_keyboard":[[{"text":"Удалить","callback_data":f"st:del:{idx}"},
                                          {"text":"Назад","callback_data":"st:menu"}]]})

def show(bot,chat,phrase):
    row = bot.db.execute("SELECT file_id FROM stickers WHERE name=?",(NAMES[phrase],)).fetchone()
    if row:
        bot.api("sendSticker",chat_id=chat,sticker=row[0])
