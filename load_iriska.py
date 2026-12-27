"""Offline burst test. No real credentials or Telegram calls."""
import collections
import sqlite3
import tempfile
import threading
import time
from iriska import Bot, Dispatcher, SendGate


def burst(n=2000, delay=.05, workers=48, rate=None):
    gate = SendGate(rate) if rate else None
    lock = threading.Lock()
    calls = collections.Counter()
    order = collections.defaultdict(list)

    def api(method, **params):
        if gate and method in ("sendMessage", "forwardMessage"):
            gate.wait()
        time.sleep(delay)
        with lock:
            calls[method] += 1
            if method == "getChatMember":
                return {"status": "creator" if params["user_id"] == 1 else "member"}
            if method == "getChat":
                return {"type": "supergroup"}
            if method == "forwardMessage":
                chat = params["from_chat_id"]
                assert params["chat_id"] == chat - n
                order[chat].append(params["message_id"])
            return {"message_id": 10000000 + calls[method]}

    with tempfile.TemporaryDirectory() as folder:
        path = folder + "/test.db"
        db = sqlite3.connect(path)
        Bot(db, api)
        groups = range(-n, 0)
        with db:
            db.executemany("INSERT INTO links VALUES(?,?,1)", [(i,i-n) for i in groups])
        pool = Dispatcher(path, api, workers)
        start = time.monotonic()
        batch = []
        uid = 0
        for mid, text in [(2,"Мут 2 часа мат"),(4,"Бан спам"),(4,"Бан спам")]:
            for chat in groups:
                uid += 1
                group = {"id":chat, "type":"supergroup"}
                msg = {"chat":group, "message_id":mid, "text":text,
                       "from":{"id":1,"is_bot":False,"first_name":"Admin"},
                       "reply_to_message":{"chat":group, "message_id":mid-1,
                         "from":{"id":mid,"is_bot":False,"first_name":"Test"}}}
                batch.append({"message":msg, "update_id":uid})
                if len(batch) == 100:
                    pool.submit(batch)
                    batch = []
        pool.submit(batch)
        pool.close()
        elapsed = time.monotonic()-start
        assert all(len(order[i]) == 4 and order[i][::2] == [1,3] for i in groups)
        assert calls["banChatMember"] == calls["restrictChatMember"] == n
        assert calls["deleteMessage"] == 6*n
        assert db.execute("SELECT count(*) FROM cases WHERE stage='готово' AND report IS NOT NULL").fetchone()[0] == 2*n
        assert db.execute("SELECT count(*) FROM inbox").fetchone()[0] == 0
        db.close()
        print(n, workers, delay, rate, elapsed, 2*n/elapsed, calls, flush=True)


if __name__ == "__main__":
    burst()
    burst(80, rate=24)
