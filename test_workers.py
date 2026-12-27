import io
import json
import sqlite3
import tempfile
import unittest
import urllib.error
from unittest.mock import patch
from iriska import Dispatcher, candidate, telegram
from load_iriska import burst


class Workers(unittest.TestCase):
    def test_burst(self):
        burst(50, .001, 8)

    def test_filter(self):
        for text in ["Ириска", "!помощь", "Ириска журнал -123", "!Бан спам",
                     "ИРИСКА   мут 2 часа мат","варн флуд", "предупреждение флуд"]:
            self.assertTrue(candidate({"text":text}))
        self.assertFalse(candidate({"text":"Привет всем!"}))

    def test_restart(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = tmp + "/test.db"
            sent = []
            def api(method, **p):
                sent.append(p["chat_id"])
                return {"message_id":9}
            pool = Dispatcher(path, api, 2)
            pool.close()
            db = sqlite3.connect(path)
            msg = {"chat":{"id":-1,"type":"group"},"from":{"id":2,"is_bot":False},"text":"Ириска"}
            with db:
                db.execute("INSERT INTO inbox VALUES(?,?)", (1,json.dumps(msg)))
            Dispatcher(path, api, 2).close()
            self.assertEqual(sent, [-1])
            self.assertEqual(db.execute("SELECT count(*) FROM inbox").fetchone()[0], 0)
            db.close()

    @patch("iriska.time.sleep")
    @patch("iriska.request")
    def test_rate_limit(self, request, sleep):
        err = urllib.error.HTTPError("mock",429,"wait",{},io.BytesIO(b'{"parameters":{"retry_after":3}}'))
        request.side_effect = [err, True]
        self.assertTrue(telegram("sendMessage"))
        sleep.assert_called_once_with(3)

    def test_expiring_mute(self):
        from iriska import Failure, request
        with self.assertRaises(Failure):
            request("restrictChatMember", until_date=1)

    @patch("iriska.time.monotonic", return_value=10)
    @patch("iriska.time.sleep")
    def test_spacing(self, sleep, clock):
        from iriska import SendGate
        gate = SendGate(20)
        gate.wait()
        sleep.assert_not_called()
        gate.wait()
        self.assertAlmostEqual(sleep.call_args.args[0], .05)
