"""Offline conversion only. Redirect stdout to a PRIVATE file outside the repo."""
import json
import sqlite3
import sys
from pathlib import Path


def convert(path, records=False):
    db = sqlite3.connect(Path(path).resolve().as_uri()+"?mode=ro", uri=True)
    db.row_factory = sqlite3.Row
    tables = {r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}

    def rows(table):
        return db.execute("SELECT * FROM "+table) if table in tables else ()

    out = {}
    def chat(c):
        return out.setdefault("chat:"+str(c), {})

    for r in rows("links"):
        chat(r["chat"]).update(owner=r["owner"], dest=r["dest"])
        out["dest:"+str(r["dest"])] = r["chat"]
    for r in rows("warnings"):
        out.setdefault(f"warn:{r['chat']}:{r['target']}", []).append(
            dict(id=-int(r["case_id"]), reason=r["reason"]))
    for r in rows("policies"):
        chat(r["chat"])["policy"] = json.loads(r["body"])
    for r in rows("roleplay"):
        chat(r["chat"])["adult"] = bool(r["adult"])
    for r in rows("languages"):
        out["lang:"+str(r["uid"])] = r["lang"]
    for r in rows("stickers"):
        out["sticker:"+r["name"]] = r["file_id"]
    for r in rows("access"):
        chat(r["chat"]).update(trial=r["trial_end"], free=bool(r["free"]))
    for r in rows("invoices"):
        out["invoice:"+r["token"]] = dict(actor=r["payer"], chat=r["chat"], end=0,
                                           first=r["first_charge"], cancelled=bool(r["canceled"]))
    payments = {}
    for r in rows("receipts"):
        inv = out["invoice:"+r["token"]]
        cfg = chat(inv["chat"])
        payments[r["charge"]] = dict(token=r["token"], chat=inv["chat"],
                                      refund=bool(r["refunded"]), end=r["expires"])
        if not r["refunded"] and r["expires"] > cfg.get("end", 0):
            cfg.update(invoice=r["token"], end=r["expires"])
    db.close()
    def quote(s):
        return "'"+s.replace("'", "''")+"'"
    for table, column, values in (("state","k",out),("receipts","charge",payments)):
        if not records:
            yield f"CREATE TABLE IF NOT EXISTS {table} ({column} TEXT PRIMARY KEY,v TEXT) WITHOUT ROWID;"
        for k, v in values.items():
            if records:
                yield [table,k,v]
                continue
            yield f"INSERT OR IGNORE INTO {table} VALUES({quote(k)},{quote(json.dumps(v,ensure_ascii=False))});"


if __name__ == "__main__":
    if "--import" not in sys.argv:
        for line in convert(sys.argv[1]):
            print(line)
    else:
        import os
        import urllib.request
        from urllib.parse import urlsplit
        url = os.environ["IRISKA_URL"].rstrip("/")
        host = urlsplit(url)
        if host.scheme != "https" or not host.hostname or not host.hostname.endswith(".workers.dev") or host.path:
            raise SystemExit("Use the HTTPS workers.dev address of your new Worker")
        data = list(convert(sys.argv[1], records=True))
        for i in range(0, len(data), 50):
            request = urllib.request.Request(url+"/import",json.dumps(data[i:i+50]).encode(),
                {"Authorization":"Bearer "+os.environ["IMPORT_SECRET"],"Content-Type":"application/json"})
            with urllib.request.urlopen(request, timeout=30) as res:
                if res.status != 200:
                    raise SystemExit("Import failed")
        print("Processed", len(data))
