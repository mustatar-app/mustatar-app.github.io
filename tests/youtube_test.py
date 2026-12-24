"""A YouTube link is heard by Google's service (here a pretend one), on the server, with the app closed: a quarter of an hour at
a time until the video ends; a busy moment waits in line, a full day waits for tomorrow and does not hold other work up, and a
video that cannot be opened says so. The app asks once whether the person is 18 or older, never advises a downloader, and
brings the words back into notes. Starts its own server.
Run in the repo:  python3 tests/youtube_test.py http://localhost:8765/"""
import asyncio, json, os, re, signal, subprocess, sys, tempfile, threading, time, urllib.error, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/"
PORT, API, ROOT = 8789, "http://127.0.0.1:8789", os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SEEN, WHEN, STATE = [], [], {"busy": 0, "full": False}
def limit(quota, delay="2s"): return json.dumps({"error": {"code": 429, "status": "RESOURCE_EXHAUSTED", "message": "quota", "details": [{"violations": [{"quotaId": quota, "quotaValue": "20"}]}, {"retryDelay": delay}]}}).encode()
class FakeGoogle(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def answer(self, code, body): self.send_response(code); self.send_header("content-type", "application/json"); self.end_headers(); self.wfile.write(body)
    def do_POST(self):
        q = json.loads(self.rfile.read(int(self.headers.get("content-length") or 0)) or b"{}"); f = q["contents"][0]["parts"][0]
        vid, start, model = f["fileData"]["fileUri"][-11:], int(f["videoMetadata"]["startOffset"][:-1]), self.path.split("/")[-1].split(":")[0]; SEEN.append((vid, start, model)); WHEN.append((vid, start, model, time.time()))
        if STATE["full"] or model == "gemini-3.8-flash": return self.answer(429, limit("GenerateRequestsPerDayPerProjectPerModel-FreeTier"))   # the best model is used up today
        if vid == "stuckvideo1" and model == "gemini-3.5-flash-lite": time.sleep(5)   # hangs, as it really did on 24 December
        if vid == "stuckvideo1" and model == "gemini-3.1-flash-lite": return self.answer(524, b"<html>timeout</html>")
        if vid == "privatevid1": return self.answer(400, b'{"error":{"message":"Cannot fetch content from the provided URL."}}')
        if vid == "longvideo01" and start == 900 and STATE["busy"] < 3: STATE["busy"] += 1; return self.answer(429, limit("GenerateRequestsPerMinutePerProjectPerModel-FreeTier"))
        text = {0: f"كلام الربع الأول من {vid}", 900: "كلام الربع الثاني", 1800: "كلام الربع الثالث\n[[END]]"}.get(start, "[[END]]")
        if vid in ("shortvideo1", "stuckvideo1", "cutvideo001"): text = "A short talk about patience.\n[[END]]"
        if vid == "cutvideo001" and model == "gemini-3.5-flash-lite": text = "A short ta"
        out = {"candidates": [{"content": {"parts": [{"text": text}]}, "finishReason": "MAX_TOKENS" if text.endswith("ta") else "STOP"}]}
        if "stream" in self.path: self.send_response(200); self.send_header("content-type", "text/event-stream"); self.end_headers(); return self.wfile.write(b"data: " + json.dumps(out).encode() + b"\n\n")
        self.answer(200, json.dumps(out).encode())
bad = []
def ok(c, name, more=""): print(("PASS " if c else "FAIL ") + name + ("" if c else f"  — {more}")); bad.extend([] if c else [name])
def call(method, path, tok=None, body=None):
    r = urllib.request.Request(API + path, data=json.dumps(body).encode() if body is not None else None, method=method, headers={"origin": "http://localhost:8765", "content-type": "application/json", **({"authorization": "Bearer " + tok} if tok else {})})
    try:
        with urllib.request.urlopen(r, timeout=60) as x: return x.status, json.loads(x.read() or b"{}")
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read() or b"{}")
def wait(jid, tok, until, secs=90):
    t0, s = time.time(), {}
    while time.time() - t0 < secs:
        s = call("GET", f"/jobs/{jid}", tok)[1]
        if until(s): break
        time.sleep(1)
    return s
async def app():
    async with async_playwright() as p:
        b = await p.chromium.launch(); c = await b.new_context(service_workers="block", viewport=dict(width=390, height=844)); pg = await c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await c.route("**/server.json*", lambda r: r.fulfill(json={"url": API})); await c.route(re.compile(r"^https?://(?!localhost|127\.0\.0\.1)"), lambda r: r.abort())
        note = {"title": "الصبر", "sections": [{"heading": "الصبر", "blocks": [{"t": "text", "text": "فضل الصبر"}]}]}
        await c.route(API + "/write", lambda r: r.fulfill(status=200, headers={"content-type": "text/event-stream", "access-control-allow-origin": "*"}, body="data: " + json.dumps({"choices": [{"delta": {"content": json.dumps(note)}, "finish_reason": "stop"}]}) + "\n\ndata: [DONE]\n\n"))
        await c.route(API + "/ytmeta*", lambda r: r.fulfill(json={"title": "محاضرة"}, headers={"access-control-allow-origin": "*"}))
        cdp = await c.new_cdp_session(pg); await cdp.send("WebAuthn.enable"); await cdp.send("WebAuthn.addVirtualAuthenticator", {"options": {"protocol": "ctap2", "transport": "internal", "hasResidentKey": True, "hasUserVerification": True, "isUserVerified": True}})
        await c.add_init_script("for (const [k, v] of Object.entries({ welcomed: true, opened: true, dailyWord: false, autoCorrect: false, plan: 'test', uiLang: 'ar' })) if (localStorage.getItem('jn_' + k) === null) localStorage.setItem('jn_' + k, JSON.stringify(v));")
        await pg.goto(BASE); await pg.wait_for_function("window.JundLater && JundLater.all"); await pg.wait_for_timeout(800)
        async def paste(link):
            await pg.evaluate("t => JundWork.panel({ text: t })", link); await pg.click("#wk-go")
        # the question comes first, once
        await paste("https://youtu.be/shortvideo1"); await pg.wait_for_selector(".pk-ask"); q = await pg.inner_text(".pk-ask"); ok("١٨" in q and "Google" in q, "before the first link the app asks: 18 or older?", q)
        await pg.screenshot(path="/tmp/yt-ask.png"); await pg.click(".pk-ask [data-v='0']"); await pg.wait_for_timeout(400); e = await pg.inner_text("#wk-err"); ok("١٨" in e and "＋" in e and not SEEN, "“no” sends nothing, and shows the other way: add the file", e)
        await pg.click("#wk-go"); await pg.wait_for_selector(".pk-ask"); await pg.click(".pk-ask [data-v='1']")
        async def notes(n, secs=60):
            for _ in range(secs * 2):
                l = await pg.evaluate("JundRecs.all().then(l => l.map(x => [x.name, x.status, x.noteId || '', x.text || '', x.err || '']))")
                if len([x for x in l if x[1] == "done"]) >= n or any(x[1] == "failed" for x in l): break
                await pg.wait_for_timeout(500)
            return l
        l = await notes(1); ok(l and l[0][1] == "done" and "patience" in l[0][3] and "END" not in l[0][3], "without an account the phone asks for the video itself, and the notes are made", l)
        # signed in: the server does it, with the app closed
        await pg.evaluate("JN.show('settings')"); await pg.wait_for_timeout(500); await pg.fill("#acct-name", "YouTube Test"); await pg.click("#acct-create")
        for _ in range(40):
            tok = await pg.evaluate("JSON.parse(localStorage.getItem('jn_mstToken') || 'null')")
            if tok: break
            await pg.wait_for_timeout(500)
        ok(bool(tok), "signed in with a pretend passkey"); SEEN.clear()
        await paste("https://www.youtube.com/watch?v=longvideo01"); await pg.wait_for_timeout(2500); ok(not await pg.query_selector(".pk-ask"), "the question is not asked again")
        jobs = await pg.evaluate("Object.values(JSON.parse(localStorage.getItem('jn_srvJobs') || '{}'))"); ok(len(jobs) == 1 and jobs[0].get("yt"), "the video is a job on the server", jobs); await pg.close()
        s = wait(jobs[0]["id"], tok, lambda x: x.get("state") in ("done", "error")); ok(s.get("state") == "done" and s.get("n") == 3, "with the app closed the server hears it to its end", s)
        ok([x[1] for x in SEEN].count(0) and STATE["busy"] == 3 and max(x[1] for x in SEEN) <= 2700, "a busy moment waits in line; at most one quarter is asked past the end", SEEN)
        at = {s_: min(t for v_, s0, m_, t in WHEN if v_ == "longvideo01" and s0 == s_) for s_ in (0, 900, 1800)}; ok(at[900] - at[0] >= 0 and at[1800] - at[900] < 3, "after the first quarter, three are heard at the same time", at)
        ok([x[2] for x in SEEN].count("gemini-3.8-flash") <= 1, "a model that is used up today is not asked again and again", [x[2] for x in SEEN])
        pg = await c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e))); await pg.goto(BASE); await pg.wait_for_function("window.JundLater && JundLater.all"); l = await notes(2)
        t = next((x for x in l if "الربع" in x[3]), ["", "", "", "", ""]); ok(t[1] == "done" and "الأول" in t[3] and t[3].index("الثاني") < t[3].index("الثالث"), "opened again, the words come back in order and become notes", l)
        x = await pg.evaluate("id => JN.allLessons().then(l => { const x = l.find(y => y.id === id) || {}; return [x.yt, (x.timeline || []).map(t => [t.s, t.yt])]; })", t[2]); ok("longvideo01" in (x[0] or "") and [y[0] for y in x[1]] == [0, 900, 1800] and all(y[1] for y in x[1]), "each line of the note still leads to its minute in the video", x)
        # a video Google cannot open
        await paste("https://youtu.be/privatevid1"); l = await notes(9, 25); f = next((x for x in l if x[1] == "failed"), None); ok(f and "＋" in f[4] and not re.search("download|حمّل|Idarat|إدارة الملفات", f[4], re.I), "a closed video says why, and never advises a downloader", l)
        # an answer that is cut off, a model that hangs, one that fails: the next one is asked, and the video is heard
        for vid, what in (("cutvideo001", "an answer that was cut off is not kept: the next model hears it whole"), ("stuckvideo1", "a model that hangs and one that fails do not end the video")):
            code, r = call("POST", "/jobs", tok, {"yt": "https://youtu.be/" + vid, "title": vid}); t1 = time.time(); s = await asyncio.to_thread(wait, r["id"], tok, lambda x: x.get("state") in ("done", "error"), 40); g = call("GET", f"/jobs/{r['id']}?text=1", tok)[1]
            ok(s.get("state") == "done" and "A short talk about patience." in json.dumps(g) and time.time() - t1 < 25, what, (s, [x for x in SEEN if x[0] == vid]))
        # the day is full: it waits by itself, and other work goes on
        await pg.wait_for_timeout(6000)   # the models that failed have rested
        STATE["full"] = True; await paste("https://youtu.be/longvideo02"); await pg.wait_for_timeout(9000); l = await pg.evaluate("JundRecs.all().then(l => l.map(x => [x.status, x.err || '']))"); w = [x for x in l if x[0] == "waiting"]; ok(w and "يكمل الخادم وحده" in w[0][1], "a full day is told honestly: the server goes on by itself", l)
        await pg.evaluate("JN.show('assistant')"); await pg.wait_for_timeout(300); await pg.screenshot(path="/tmp/yt-full.png")
        code, j = call("GET", "/jobs", tok); full = [x for x in j["jobs"] if x["state"] == "run"]; ok(full and full[0]["wait"] > (time.time() + 60) * 1000 and full[0]["err"] == "quota", "the job waits for tomorrow", full)
        code, r = call("POST", "/jobs", tok, {"title": "x", "n": 1, "langs": "ar"}); a = call("GET", f"/jobs/{r['id']}", tok)[1]; ok(a.get("state") == "upload", "a recording can still be sent"); STATE["left"] = (r["id"], time.time()); ok(not errs, "no page errors", errs[:2])
        await b.close(); return tok
def country():
    js = "import('./server/youtube.js').then(m => { const r = (c, h) => m.closedHere({ cf: c ? { country: c } : undefined, headers: new Headers(h ? { 'cf-ipcountry': h } : {}) }); console.log(JSON.stringify([['SA','IN','US','EG','TR'].map(c => r(c)), ['DE','FR','GB','CH','NO','SE'].map(c => r(c)), r('', 'IT'), r(''), m.ytId('https://youtube.com/shorts/longvideo01'), m.ytId('https://evil.com/watch?v=longvideo01'), m.ytId('https://youtu.be/x')])); })"
    r = subprocess.run(["node", "-e", js], cwd=ROOT, capture_output=True, text=True); v = json.loads(r.stdout or "[]")
    ok(v and not any(v[0]) and all(v[1]) and v[2] and not v[3], "links are not offered in Europe (Google's rule), and are everywhere else", r.stdout + r.stderr[-200:]); ok(v and v[4] == "longvideo01" and v[5] is None and v[6] is None, "only real YouTube links are taken")
def main():
    country(); srv = ThreadingHTTPServer(("127.0.0.1", 8798), FakeGoogle); threading.Thread(target=srv.serve_forever, daemon=True).start()
    cfg = re.sub(r"(?ms)^\[ai\].*?^binding[^\n]*\n", "", open(os.path.join(ROOT, "server/wrangler.toml"), encoding="utf-8").read()); open(os.path.join(ROOT, "server/wrangler.test.toml"), "w", encoding="utf-8").write(cfg)
    log = open("/tmp/server-yt.log", "w"); w = subprocess.Popen(["npx", "--yes", "wrangler@4", "dev", "-c", "wrangler.test.toml", "--port", str(PORT), "--ip", "127.0.0.1", "--persist-to", tempfile.mkdtemp(), "--var", "GEMINI_API_KEY:test", "--var", "GEMINI_BASE:http://127.0.0.1:8798", "--var", "JOB_KEEP_MS:90000", "--var", "YT_START_MS:2500"], cwd=os.path.join(ROOT, "server"), stdout=log, stderr=log, start_new_session=True)
    try:
        for _ in range(90):
            try: ready = call("GET", "/")[1]; break
            except Exception: time.sleep(1)
        else: raise SystemExit("the server did not start: " + open("/tmp/server-yt.log").read()[-800:])
        ok(ready.get("ytjobs") and not ready.get("noyt"), "the server says it can hear videos", ready); ok(call("POST", "/jobs", None, {"yt": "https://youtu.be/longvideo01"})[0] == 401, "without an account there are no server jobs")
        tok = asyncio.run(app()); jid, t = STATE["left"]
        time.sleep(max(0, 66 - (time.time() - t))); left = [x["id"] for x in call("GET", "/jobs", tok)[1]["jobs"]]   # three days are 90 seconds in this test, two days 60
        ok(jid not in left and left, "what was never finished is deleted by itself, on time, and what waits is not", left); ok(call("POST", "/jobs", tok, {"yt": "https://evil.com/x"})[0] == 400, "a link that is not YouTube is refused")
    finally:
        os.killpg(w.pid, signal.SIGTERM); srv.shutdown()
    print("ALL PASSED" if not bad else f"FAILED: {len(bad)}"); sys.exit(1 if bad else 0)
main()
