"""Reminders with the app closed (browser and home screen): each phone has its own store and its own alarm on the server
(server/phone.js). A due reminder wakes the phone once, at its time; a busy notification service is asked again; a phone that
switched off is forgotten; a phone from the old shared store moves over without a reminder twice or lost; many phones cost
nothing while nothing is due. Starts its own server and a pretend notification service.
Run in the repo:  python3 tests/reminders_test.py"""
import json, os, re, signal, subprocess, sys, tempfile, threading, time, urllib.error, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
PORT, API, ROOT = 8790, "http://127.0.0.1:8790", os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
KNOCKS, FAIL = [], {}
class Push(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_POST(self):
        who = self.path.split("/")[-1]; KNOCKS.append((who, time.time(), self.headers.get("authorization", "")[:8]))
        code = FAIL.get(who, 201)
        if code == "once": FAIL[who] = 201; code = 500
        self.send_response(code); self.send_header("content-length", "0"); self.end_headers()
bad = []
def ok(c, name, more=""): print(("PASS " if c else "FAIL ") + name + ("" if c else f"  — {more}")); bad.extend([] if c else [name])
def call(path, body=None):
    r = urllib.request.Request(API + path, data=json.dumps(body).encode() if body is not None else None, headers={"origin": "http://localhost:8765", "content-type": "application/json"})
    try:
        with urllib.request.urlopen(r, timeout=30) as x: return x.status, json.loads(x.read() or b"{}")
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read() or b"{}")
pid = lambda n: f"{n:032x}"
sync = lambda n, rem, host="fcm.googleapis.com": call("/push/sync", {"id": pid(n), "sub": {"endpoint": f"https://{host}/fcm/send/{pid(n)}", "keys": {}}, "reminders": rem})
at = lambda s: int((time.time() + s) * 1000)
knocks = lambda n: [k for k in KNOCKS if k[0] == pid(n)]
def main():
    srv = ThreadingHTTPServer(("127.0.0.1", 8797), Push); threading.Thread(target=srv.serve_forever, daemon=True).start()
    cfg = re.sub(r"(?ms)^\[ai\].*?^binding[^\n]*\n", "", open(os.path.join(ROOT, "server/wrangler.toml"), encoding="utf-8").read()); open(os.path.join(ROOT, "server/wrangler.test.toml"), "w", encoding="utf-8").write(cfg)
    state = tempfile.mkdtemp(); log = open("/tmp/server-rem.log", "w")
    # a phone from before, in the old shared store: one reminder already shown, one still to come
    old = {"sub": {"endpoint": f"https://fcm.googleapis.com/fcm/send/{pid(9)}"}, "reminders": [{"at": at(-60), "title": "shown", "body": "", "tag": "a", "sent": True}]}
    def put(k, v): subprocess.run(["npx", "--yes", "wrangler@4", "kv", "key", "put", k, v, "--binding", "PUSH", "--local", "--preview", "false", "-c", "wrangler.test.toml", "--persist-to", state], cwd=os.path.join(ROOT, "server"), stdout=log, stderr=log, check=True)
    put("s:" + pid(9), json.dumps(old)); put("index", json.dumps([pid(9)]))
    w = subprocess.Popen(["npx", "--yes", "wrangler@4", "dev", "-c", "wrangler.test.toml", "--port", str(PORT), "--ip", "127.0.0.1", "--persist-to", state, "--var", "PUSH_BASE:http://127.0.0.1:8797"], cwd=os.path.join(ROOT, "server"), stdout=log, stderr=log, start_new_session=True)
    try:
        for _ in range(90):
            try: call("/"); break
            except Exception: time.sleep(1)
        else: raise SystemExit("the server did not start: " + open("/tmp/server-rem.log").read()[-800:])
        ok(len(call("/push/key")[1].get("key", "")) > 80, "the server has its signing key")
        ok(sync(1, [], "evil.example")[0] == 400 and call("/push/sync", {"id": "x"})[0] == 400, "only real notification services, and real phones, are taken")
        c, r = sync(1, [{"at": at(6), "title": "صلاة العصر", "body": "حان الوقت", "tag": "asr"}, {"at": at(3600), "title": "later", "body": "", "tag": "l"}]); t = time.time() + 6
        ok(c == 200 and r["count"] == 2, "a phone sends its reminders", r); time.sleep(3); ok(not knocks(1), "nothing rings before its time"); time.sleep(6); k = knocks(1)
        ok(len(k) == 1 and abs(k[0][1] - t) < 2.5 and k[0][2] == "vapid t=", "at its time the phone is woken once, signed", k)
        d = call(f"/push/due?id={pid(1)}")[1]["due"]; ok([x["title"] for x in d] == ["صلاة العصر"], "and shows the right words", d)
        sync(1, [{"at": at(-3), "title": "صلاة العصر", "body": "حان الوقت", "tag": "asr"}, {"at": at(3600), "title": "later", "body": "", "tag": "l"}]); time.sleep(3); ok(len(knocks(1)) == 1, "what was shown is not shown again after the app sends its list anew", knocks(1))
        # two at the same moment are one knock; one taken away does not ring
        sync(2, [{"at": at(4), "title": "a", "tag": "a"}, {"at": at(4), "title": "b", "tag": "b"}, {"at": at(7), "title": "c", "tag": "c"}]); time.sleep(1); sync(2, [{"at": at(3), "title": "a", "tag": "a"}, {"at": at(3), "title": "b", "tag": "b"}]); time.sleep(9)
        ok(len(knocks(2)) == 1 and len(call(f"/push/due?id={pid(2)}")[1]["due"]) == 2, "two together are one knock, and a reminder that was removed stays silent", knocks(2))
        # the person switched notifications off
        FAIL[pid(3)] = 410; sync(3, [{"at": at(2), "title": "x", "tag": "x"}, {"at": at(5), "title": "y", "tag": "y"}]); time.sleep(8); ok(len(knocks(3)) == 1 and not call(f"/push/due?id={pid(3)}")[1]["due"], "a phone that switched off is forgotten", knocks(3))
        sync(7, [{"at": at(3), "title": "x", "tag": "x"}]); call("/push/forget", {"id": pid(7)}); time.sleep(5); ok(not knocks(7) and not call(f"/push/due?id={pid(7)}")[1]["due"], "a phone whose person switched notifications off is forgotten at once")
        # the test button
        sync(4, []); r = call("/push/test", {"id": pid(4)})[1]; ok(r.get("ok") and call(f"/push/due?id={pid(4)}")[1]["due"][0]["title"] == "Test reminder", "the test button rings", r); ok(call("/push/test", {"id": pid(5)})[0] == 404, "and an unknown phone does not")
        # the old store: what was shown is not lost or repeated, and the phone moves at its first visit
        ok([x["title"] for x in call(f"/push/due?id={pid(9)}")[1]["due"]] == ["shown"], "a phone from before still finds its reminders")
        sync(9, [{"at": at(3), "title": "new", "tag": "n"}]); time.sleep(6); ok(len(knocks(9)) == 1, "after its first visit it rings from its own store, once", knocks(9))
        # a busy notification service (waits a minute, so this is last), and many quiet phones
        FAIL[pid(6)] = "once"; sync(6, [{"at": at(1), "title": "z", "tag": "z"}]); t0 = time.time()
        for i in range(100, 220): sync(i, [{"at": at(7200), "title": "t", "tag": "t"}])
        ok(time.time() - t0 < 40, f"120 more phones are taken in {time.time() - t0:.0f} s"); time.sleep(max(0, 68 - (time.time() - t0)))
        ok(len(knocks(6)) == 2, "a busy notification service is asked again after a minute", knocks(6)); quiet = {pid(i) for i in range(100, 220)}; ok(not [k for k in KNOCKS if k[0] in quiet], "and 120 phones with nothing due are left asleep", [k for k in KNOCKS if k[0] in quiet][:3])
    finally:
        os.killpg(w.pid, signal.SIGTERM); srv.shutdown()
    print("ALL PASSED" if not bad else f"FAILED: {len(bad)}"); sys.exit(1 if bad else 0)
main()
