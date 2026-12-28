"""Offline multi-group protection simulation. No network or persistent data."""
import json
import os
import sqlite3
import tempfile
import threading
import time
from unittest.mock import patch

from iriska import Dispatcher


def simulation(groups=2000):
    forwarded = set()
    cards = set()
    lock = threading.Lock()

    def api(method, **args):
        chat = args["chat_id"]
        if method=="getChatMember":
            return {"status":"creator" if args["user_id"]==1 else "member"}
        if method=="getChat":
            return {"type":"supergroup"}
        with lock:
            if method=="forwardMessage":
                assert args["from_chat_id"] == chat + 2*groups
                assert chat not in forwarded
                forwarded.add(chat)
            elif method=="sendMessage":
                assert chat in forwarded and chat not in cards
                assert "reply_parameters" in args
                cards.add(chat)
            else:
                raise AssertionError(method)
        return {"message_id":5}

    with tempfile.TemporaryDirectory() as directory, patch.dict(os.environ,IRISKA_BILLING="0"):
        path = directory+"/test.db"
        pool = Dispatcher(path,api,workers=16)
        chats = range(-groups,0)
        with pool.db:
            pool.db.executemany("INSERT INTO links VALUES(?,?,1)",((i,i-groups) for i in chats))
            pool.db.executemany("INSERT INTO policies VALUES(?,?)", (
                (i,json.dumps({"owner":1,"room":i-2*groups,"spam":[4,30,"mute 5"],
                               "rules":[["word","реклама","ban"]]})) for i in chats))
        started = time.monotonic()
        batch = []
        ts = int(time.time())
        messages = ["привет","как дела","обсуждаем рекалму","ещё вопрос","это рекалма?","это рекалма?"]
        for mid,text in enumerate(messages,1):
            for chat in chats:
                batch.append({"update_id":mid*groups+chat+1,"message":{
                    "date":ts,"chat":{"id":chat,"type":"supergroup"},"text":text,
                    "message_id":mid,"from":{"id":2,"is_bot":False}}})
                if len(batch)==100:
                    pool.submit(batch)
                    batch = []
        pool.submit(batch)
        pool.close()
        db = sqlite3.connect(path)
        assert not db.execute("SELECT * FROM failures").fetchall()
        assert not db.execute("SELECT * FROM inbox").fetchall()
        assert db.execute("SELECT count(*) FROM reviews WHERE state='open'").fetchone()[0]==groups
        assert len(cards)==len(forwarded)==groups
        db.close()
        print(groups,"groups,",len(messages)*groups,"messages,",len(cards),"reviews,",
              round(time.monotonic()-started,2),"seconds")


if __name__=="__main__":
    simulation()
