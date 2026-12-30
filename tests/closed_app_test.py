"""His words of 30 December: "the transcription … it's taking time. And if I close the app, it stops", and the sign-in that ended in
silence after 90 days. Against the server on this machine with a pretend Groq (as tests/jobs_test.py, plus --var SESSION_FRESH:-1).
  python3 tests/closed_app_test.py http://localhost:8765/ http://127.0.0.1:8788"""
import asyncio, json, os, subprocess, sys, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/"; API = sys.argv[2] if len(sys.argv) > 2 else "http://127.0.0.1:8788"
AUDIO = "/tmp/closed-app.mp3"
subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i", "sine=frequency=300:duration=530", "-ac", "1", "-b:a", "32k", AUDIO, "-y"], check=True)
HEARD, T = [], {"slow": .15}
class Groq(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_POST(self):
        self.rfile.read(int(self.headers.get("content-length") or 0))
        if not self.path.endswith("/audio/transcriptions"): self.send_response(404); return self.end_headers()   # the notes: not looked at here
        time.sleep(T["slow"]); HEARD.append(time.time())
        o = {"text": f"heard {len(HEARD)}", "language": "arabic", "duration": 60, "segments": [{"start": 0, "end": 5, "text": f" heard {len(HEARD)}", "no_speech_prob": .01, "avg_logprob": -.2}]}
        self.send_response(200); self.send_header("content-type", "application/json"); self.end_headers(); self.wfile.write(json.dumps(o).encode())
fails = []
def ok(c, w, more=""): print(("PASS " if c else "FAIL ") + w + ("" if c else f"  — {more}"), flush=True); (None if c else fails.append(w))
async def main():
    s = ThreadingHTTPServer(("127.0.0.1", 8799), Groq); threading.Thread(target=s.serve_forever, daemon=True).start()
    async with async_playwright() as p:
        b = await p.chromium.launch(); c = await b.new_context(service_workers="block", viewport=dict(width=390, height=844))
        await c.add_init_script("for (const [k, v] of Object.entries({ welcomed: true, opened: true, dailyWord: false, uiLang: 'en', autoCorrect: false })) if (localStorage.getItem('jn_' + k) === null) localStorage.setItem('jn_' + k, JSON.stringify(v))")
        puts, hold = [], {"after": None, "fail": 0}
        async def piece(r):
            i = r.request.url.split("idx=")[1].split("&")[0]
            if r.request.method != "PUT": return await r.continue_()
            if hold["after"] is not None and len(puts) >= hold["after"]: return await asyncio.sleep(60)   # still on its way when the app is closed
            if hold["fail"]: hold["fail"] -= 1; return await r.abort()
            puts.append((i, time.time())); await asyncio.sleep(.4); await r.continue_()
        await c.route("**/server.json*", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps({"url": API})))
        await c.route("**/api.aladhan.com/**", lambda r: r.abort()); await c.route("**/jobs/*/piece*", piece)
        pg = await c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        cdp = await c.new_cdp_session(pg); await cdp.send("WebAuthn.enable"); await cdp.send("WebAuthn.addVirtualAuthenticator", {"options": {"protocol": "ctap2", "transport": "internal", "hasResidentKey": True, "hasUserVerification": True, "isUserVerified": True}})
        await pg.goto(BASE); await pg.wait_for_function("window.JundLater?.all"); await pg.evaluate("JN.show('settings')"); await pg.fill("#acct-name", "Closed"); await pg.click("#acct-create"); await pg.wait_for_function("JSON.parse(localStorage.jn_mstToken || '\"\"')", timeout=20000); await pg.wait_for_timeout(1500)
        WORDS = "JundRecs.all().then(l => l.map(x => ({ n: x.name, s: x.status, w: (x.text || '').split('heard').length - 1, e: x.err || '' })))"
        LESSON = "() => new Promise(r => setTimeout(r, 0))"
        # the notes themselves need the AI, which is not here: the words are what is looked at
        async def words(name, limit=60):
            for _ in range(limit * 2):
                l = [x for x in await pg.evaluate(WORDS) if x["n"].startswith(name)]
                if l and l[0]["w"]: return l[0]
                await pg.wait_for_timeout(500)
            return await pg.evaluate(WORDS)
        add = "async n => { const f = document.querySelector('#zz').files[0]; await JundWork.add([{ kind: 'audio', name: n, file: new File([f], n + '.mp3', { type: 'audio/mpeg' }) }]); }"
        async def pick(n):
            await pg.evaluate("document.querySelector('#zz') || document.body.insertAdjacentHTML('beforeend', '<input type=file id=zz>')"); await pg.set_input_files("#zz", AUDIO); await pg.evaluate(add, n)
        # 1. hearing begins with the first piece, not after the last; one weak moment of the internet does not end it
        hold["fail"] = 1; await pick("first"); r = await words("first"); ok(r and isinstance(r, dict) and r["w"] == 9, "all nine minutes are heard", r)
        ok(len(HEARD) >= 9 and HEARD[0] < puts[-1][1] + .4, "the server hears while the rest is still being sent", [HEARD[0] - puts[-1][1]])
        at = [x[1] for x in puts]; ok(any(at[i + 2] - at[i] < .3 for i in range(1, 7)), "three pieces are sent at the same time", [round(x[1] - puts[0][1], 2) for x in puts])
        # 2. closed while sending: what was sent is heard meanwhile; opened again, only the rest is sent
        puts.clear(); HEARD.clear(); hold["after"] = 4; await pick("second"); await pg.wait_for_timeout(3000); n4 = len(puts); await pg.goto("about:blank"); await asyncio.sleep(2.5)
        ok(n4 == 4 and len(HEARD) == 4, "closed in the middle of sending: the four pieces that arrived are heard", [n4, len(HEARD)])
        hold["after"] = None; await pg.goto(BASE); r = await words("second"); ok(isinstance(r, dict) and r["w"] == 9 and len(puts) == 9 and len(HEARD) == 9, "opened again: only the other five are sent, nothing is heard twice", [r, len(puts), len(HEARD)])
        # 3. closed after sending: heard with the app closed; opened again, nothing is sent and the words are there
        puts.clear(); HEARD.clear(); T["slow"] = 1.2; await pick("third")
        for _ in range(60):
            if len(puts) == 9: break
            await pg.wait_for_timeout(200)
        await pg.wait_for_timeout(700); await pg.goto("about:blank"); before = len(HEARD); await asyncio.sleep(12); T["slow"] = .15
        ok(before < 9 and len(HEARD) == 9, "closed after sending: the server hears the rest by itself", [before, len(HEARD)])
        await pg.goto(BASE); r = await words("third"); ok(isinstance(r, dict) and r["w"] == 9 and len(puts) == 9, "opened again: the words are there and nothing was sent again", [r, len(puts)])
        # 4. the sign-in is made new while the app is used
        t0 = await pg.evaluate("localStorage.jn_mstToken"); await pg.wait_for_timeout(1100); await pg.evaluate("JN.cloud.pull()"); t1 = await pg.evaluate("localStorage.jn_mstToken"); ok(t0 != t1 and len(t1) > 40, "using the app makes the sign-in new again"); await pg.evaluate("JN.cloud.pull()"); ok(await pg.evaluate("JN.cloud.on()"), "and the new one works")
        # 5. it ended: the person is told, and what is changed meanwhile wins over the older copy
        put = "async t => { await __jn.idb.put({ id: 'L9', date: '2026-12-01T08:00:00Z', subject: { id: 's', name: 'S' }, unit: 'U', transcript: '', notes: { title: t, sections: [] } }); JN.cloud.push({ id: 'L9' }); }"
        await pg.evaluate(put, "OLD"); await pg.wait_for_timeout(3000); await pg.evaluate("localStorage.jn_mstToken = JSON.stringify('AAAA.BBBB')"); await pg.evaluate("JN.cloud.pull().catch(() => 0)"); await pg.wait_for_timeout(1200)
        t = await pg.inner_text("#toast"); ok("sign-in has ended" in t and "Sign in" in t, "when the sign-in ends the person is told, with a button", t)
        await pg.evaluate(put, "NEW"); await pg.evaluate("JundKeep.save({ id: 'n9', title: '', text: 'written while signed out', items: null, color: '', labels: [] })"); await pg.evaluate("__jn.idb.put({ id: 'L8', date: '2026-12-01T08:00:00Z', subject: { id: 's', name: 'S' }, unit: 'U', transcript: '', notes: { title: 'other', sections: [] } })")
        await pg.click("#toast .tst-act"); await pg.wait_for_timeout(600); await pg.click("#acct-signin"); await pg.wait_for_function("JN.cloud.on()", timeout=20000); await pg.wait_for_timeout(4000)
        ok(await pg.evaluate("__jn.idb.get('L9').then(l => l.notes.title)") == "NEW", "signing in again keeps the newer lesson, not the old copy")
        await pg.evaluate("localStorage.jn_mstSeq = '0'; __jn.idb.del('L9')"); await pg.evaluate("JN.cloud.pull()"); ok(await pg.evaluate("__jn.idb.get('L9').then(l => l?.notes.title)") == "NEW", "and the newer one is now in the private space")
        # 6. the same after pressing "Sign out" oneself, without any warning
        await pg.evaluate("localStorage.jn_mstEndedSaid = '\"\"'; JN.show('settings')"); await pg.click("#acct-signout"); await pg.locator("dialog[open] .primary, dialog[open] .danger").first.click(); await pg.wait_for_timeout(1200)
        ok(not await pg.evaluate("JN.cloud.on()") and not await pg.evaluate("(t => t && !t.hidden && /ended/.test(t.innerText))(document.querySelector('#toast'))"), "signing out oneself brings no warning", await pg.evaluate("[JN.cloud.on(), localStorage.jn_mstEnded, document.querySelector('#toast')?.innerText]")); await pg.evaluate(put, "NEWEST"); await pg.click("#acct-signin"); await pg.wait_for_function("JN.cloud.on()", timeout=20000); await pg.wait_for_timeout(3500)
        ok(await pg.evaluate("__jn.idb.get('L9').then(l => l.notes.title)") == "NEWEST", "and the change made while signed out is kept")
        errs = [e for e in errs if "localStorage" not in e]; ok(not errs, "no errors", errs); await b.close()
asyncio.run(main()); print("\nALL PASSED" if not fails else f"\n{len(fails)} FAILED"); sys.exit(1 if fails else 0)
