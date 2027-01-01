"""Recordings heard on the server (the work goes on when the app is closed), against the server on this machine:
a signed-in person makes a job, uploads three pieces (one in two parts), starts it, and the server's alarm hears them
— waiting in line once when the pretend Groq is busy — and gives back every piece's words, in order.
Run:  (cd server && npx wrangler dev -c wrangler.test.toml --port 8788 --ip 127.0.0.1 --var GROQ_API_KEY:gsk_test --var GROQ_BASE:http://127.0.0.1:8799) &
      python3 -m http.server 8765 &   python3 tests/jobs_test.py http://localhost:8765/ http://127.0.0.1:8788"""
import asyncio, json, sys, threading, time, urllib.request, urllib.error
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/"
API = sys.argv[2] if len(sys.argv) > 2 else "http://127.0.0.1:8788"
STATE = {"n": 0, "refused": 0, "sizes": [], "busy_at": 0, "ok_at": 0}

class FakeGroq(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_POST(self):
        n = int(self.headers.get("content-length") or 0); body = self.rfile.read(n)
        if not self.path.endswith("/audio/transcriptions"):
            self.send_response(404); self.end_headers(); return
        STATE["busy_at"] = STATE["busy_at"] or time.time()
        if time.time() - STATE["busy_at"] < 2:   # for two seconds every model refuses every piece (three come at the same time): the job must wait in line, then carry on
            STATE["refused"] += 1
            self.send_response(429); self.send_header("retry-after", "2"); self.send_header("content-type", "application/json"); self.end_headers()
            self.wfile.write(b'{"error":{"message":"Rate limit reached. Please try again in 2s."}}'); return
        STATE["n"] += 1; STATE["sizes"].append(n); STATE["ok_at"] = STATE["ok_at"] or time.time()
        marker = b"PIECE-" in body and body[body.index(b"PIECE-") + 6: body.index(b"PIECE-") + 7].decode() or "?"
        out = {"text": f"part {marker}", "language": "arabic", "duration": 60, "segments": [{"start": 0, "end": 5, "text": f" part {marker}", "no_speech_prob": 0.01, "avg_logprob": -0.2}]}
        self.send_response(200); self.send_header("content-type", "application/json"); self.end_headers()
        self.wfile.write(json.dumps(out).encode())

fails = []
def check(ok, w): print(("PASS " if ok else "FAIL ") + w); (None if ok else fails.append(w))

def call(method, path, token=None, body=None, raw=None, ctype="application/json"):
    h = {"origin": "http://localhost:8765"}
    if token: h["authorization"] = "Bearer " + token
    data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
    if data is not None: h["content-type"] = ctype
    req = urllib.request.Request(API + path, data=data, headers=h, method=method)
    try:
        with urllib.request.urlopen(req, timeout=60) as r: return r.status, json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b"{}")

async def sign_up():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(service_workers="block"); pg = await ctx.new_page()
        await pg.route("**/server.json*", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps({"url": API})))
        await pg.route("**/api.aladhan.com/**", lambda r: r.abort())
        cdp = await ctx.new_cdp_session(pg); await cdp.send("WebAuthn.enable")
        await cdp.send("WebAuthn.addVirtualAuthenticator", {"options": {"protocol": "ctap2", "transport": "internal", "hasResidentKey": True, "hasUserVerification": True, "isUserVerified": True}})
        await pg.add_init_script("localStorage.setItem('jn_welcomed','true');localStorage.setItem('jn_opened','true');localStorage.setItem('jn_dailyWord','false')")
        await pg.goto(BASE); await pg.wait_for_timeout(1500)
        await pg.evaluate("JN.show('settings')"); await pg.wait_for_timeout(500)
        await pg.fill("#acct-name", "Jobs Test"); await pg.click("#acct-create")
        tok = None
        for _ in range(40):
            tok = await pg.evaluate("JSON.parse(localStorage.getItem('jn_mstToken') || 'null')")
            if tok: break
            await pg.wait_for_timeout(500)
        await b.close(); return tok

def main():
    srv = ThreadingHTTPServer(("127.0.0.1", 8799), FakeGroq); threading.Thread(target=srv.serve_forever, daemon=True).start()
    code, _ = call("POST", "/jobs", body={"n": 3})
    check(code == 401, f"without signing in there are no server jobs ({code})")
    tok = asyncio.run(sign_up())
    check(bool(tok), "signed in with a pretend passkey")
    code, j = call("POST", "/jobs", tok, {"title": "درس الفقه", "n": 3, "langs": "ar,en", "ui": "ar"})
    check(code == 200 and j.get("id"), f"a job is made ({code} {j})")
    jid = j.get("id")
    piece = lambda k, size=3000: (b"PIECE-" + str(k).encode() + b"-") + b"\0" * size
    code, r = call("PUT", f"/jobs/{jid}/piece?idx=0&part=0&parts=1&mime=audio/mpeg&s=0&e=60", tok, raw=piece(1), ctype="audio/mpeg")
    check(code == 200 and r.get("ok"), f"piece 1 uploaded ({code} {r})")
    p2 = piece(2, 4000)
    call("PUT", f"/jobs/{jid}/piece?idx=1&part=0&parts=2&mime=audio/mpeg&s=60&e=120", tok, raw=p2[:2000], ctype="audio/mpeg")
    code, have = call("GET", f"/jobs/{jid}/have", tok)
    check(sorted(have.get("have", [])) == [0], f"a piece in two parts counts only when both parts are there ({have})")
    call("PUT", f"/jobs/{jid}/piece?idx=1&part=1&parts=2&mime=audio/mpeg&s=60&e=120", tok, raw=p2[2000:], ctype="audio/mpeg")
    call("PUT", f"/jobs/{jid}/piece?idx=2&part=0&parts=1&mime=audio/mpeg&s=120&e=150", tok, raw=piece(3), ctype="audio/mpeg")
    code, have = call("GET", f"/jobs/{jid}/have", tok)
    check(sorted(have.get("have", [])) == [0, 1, 2], f"the server has all three pieces ({have})")
    code, r = call("POST", f"/jobs/{jid}/start", tok, {})
    check(code == 200 and r.get("ok"), "the job starts")
    t0 = time.time(); st = {}
    while time.time() - t0 < 120:
        code, st = call("GET", f"/jobs/{jid}", tok)
        if st.get("state") in ("done", "error"): break
        time.sleep(2)
    print("job:", st, "groq calls:", STATE["n"], STATE["sizes"])
    check(st.get("state") == "done" and st.get("done") == 3, f"the server heard every piece by itself ({st.get('state')}, {st.get('done')}/3)")
    check(STATE["refused"] >= 2 and STATE["ok_at"] - STATE["busy_at"] >= 1.9, f"when the AI was full it waited in line (about {STATE['ok_at'] - STATE['busy_at']:.1f} s), then carried on by itself")
    check(STATE["sizes"] and STATE["sizes"][1] > STATE["sizes"][0], "the piece uploaded in two parts reached the AI whole")
    code, full = call("GET", f"/jobs/{jid}?text=1", tok)
    texts = [x["t"] for x in full.get("pieces", [])]
    check(texts == ["part 1", "part 2", "part 3"] and [x["s"] for x in full["pieces"]] == [0, 60, 120], f"every piece's words come back in order, with their times ({texts})")
    check([x.get("m") for x in full["pieces"]] == [[0, 0]] * 3, f"and the second at which each sentence begins, for the full transcript ({[x.get('m') for x in full['pieces']]})")
    code, lst = call("GET", "/jobs", tok)
    check(any(x["id"] == jid for x in lst.get("jobs", [])), "the job is in the person's list")
    code, r = call("DELETE", f"/jobs/{jid}", tok)
    code, st = call("GET", f"/jobs/{jid}", tok)
    check(code == 404, "a job can be removed")
    srv.shutdown()
    print("FAIL " + ", ".join(fails) if fails else "ALL PASSED"); sys.exit(1 if fails else 0)

main()
