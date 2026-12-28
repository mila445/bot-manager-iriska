import sqlite3
import tempfile
import unittest
import json
from pathlib import Path
from cloud.migrate import convert


class Migration(unittest.TestCase):
    def test_legacy(self):
        with tempfile.TemporaryDirectory() as root:
            file = Path(root) / "synthetic.db"
            db = sqlite3.connect(file)
            db.executescript("""
            CREATE TABLE links(chat,dest,owner);
            INSERT INTO links VALUES(-1,-2,1);
            CREATE TABLE warnings(case_id,chat,target,reason);
            INSERT INTO warnings VALUES(1,-1,2,'a''b');
            CREATE TABLE roleplay(chat,adult);
            INSERT INTO roleplay VALUES(-1,0);
            """)
            db.close()
            target = sqlite3.connect(":memory:")
            for _ in range(2):
                target.executescript("\n".join(convert(file)))
            state = {k:json.loads(v) for k,v in target.execute("SELECT * FROM state")}
            self.assertEqual(state["chat:-1"],dict(dest=-2,owner=1,adult=False))
            self.assertEqual(state["warn:-1:2"],[dict(id=-1,reason="a'b")])
            target.close()
