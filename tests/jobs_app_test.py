"""The app sends a recording to the server when signed in (the work goes on when the app is closed):
it uploads the pieces, the server hears them, and the words come back; reopening the app picks up a recording the
server finished while the app was closed. Against the server on this machine with a pretend Groq.
Run:  (server on 8788 as in tests/jobs_test.py)   python3 tests/jobs_app_test.py http://localhost:8765/ http://127.0.0.1:8788"""
import asyncio, json, os, subprocess, sys, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/"
API = sys.argv[2] if len(sys.argv) > 2 else "http://127.0.0.1:8788"
AUDIO = "/tmp/jobs-app.mp3"
if not os.path.exists(AUDIO):
    subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i", "sine=frequency=300:duration=170", "-ac", "1", "-b:a", "32k", AUDIO, "-y"], check=True)
CALLS = []

class FakeGroq(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_POST(self):
        n = int(self.headers.get("content-length") or 0); self.rfile.read(n)
        CALLS.append(n)
        out = {"text": f"heard piece {len(CALLS)}", "language": "arabic", "duration": 60, "segments": [{"start": 0, "end": 5, "text": f" heard piece {len(CALLS)}", "no_speech_prob": 0.01, "avg_logprob": -0.2}]}
        self.send_response(200); self.send_header("content-type", "application/json"); self.end_headers(); self.wfile.write(json.dumps(out).encode())

fails = []
def check(ok, w): print(("PASS " if ok else "FAIL ") + w); (None if ok else fails.append(w))

async def main():
    srv = ThreadingHTTPServer(("127.0.0.1", 8799), FakeGroq); threading.Thread(target=srv.serve_forever, daemon=True).start()
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(service_workers="block"); pg = await ctx.new_page()
        errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.route("**/server.json*", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps({"url": API})))
        await pg.route("**/api.aladhan.com/**", lambda r: r.abort())
        cdp = await ctx.new_cdp_session(pg); await cdp.send("WebAuthn.enable")
        await cdp.send("WebAuthn.addVirtualAuthenticator", {"options": {"protocol": "ctap2", "transport": "internal", "hasResidentKey": True, "hasUserVerification": True, "isUserVerified": True}})
        await pg.add_init_script("localStorage.setItem('jn_welcomed','true');localStorage.setItem('jn_opened','true');localStorage.setItem('jn_dailyWord','false');localStorage.setItem('jn_autoMake','false');localStorage.setItem('jn_autoCorrect','false');localStorage.setItem('jn_plan',JSON.stringify('test'))")
        await pg.goto(BASE); await pg.wait_for_timeout(1500)
        await pg.evaluate("JN.show('settings')"); await pg.wait_for_timeout(400)
        await pg.fill("#acct-name", "App Jobs"); await pg.click("#acct-create")
        for _ in range(40):
            if await pg.evaluate("!!JSON.parse(localStorage.getItem('jn_mstToken') || 'null')"): break
            await pg.wait_for_timeout(500)
        check(await pg.evaluate("!!JSON.parse(localStorage.getItem('jn_mstToken') || 'null')"), "signed in")

        await pg.evaluate("JN.show('new')"); await pg.wait_for_timeout(300)
        await pg.set_input_files("#file", AUDIO)
        seen_server = False; st = None
        for _ in range(90):
            await pg.wait_for_timeout(1000)
            st = await pg.evaluate("__jn.pending().map(p => ({s: p.status, bad: !!p.bad, text: p.text || '', job: p.jobId || ''}))[0]")
            if st and ('server' in st['s'] or 'الخادم' in st['s']): seen_server = True
            if st and (st['bad'] or st['text']): break
        print("item:", st, "groq calls:", len(CALLS))
        check(seen_server or (st and st['job']), "the recording went to the server")
        check(st and not st['bad'] and st['text'].count('heard piece') == 3, "the server heard all three pieces and the words came back")
        jobs = await pg.evaluate("JSON.parse(localStorage.getItem('jn_srvJobs') || '{}')")
        check(len(jobs) == 1, "the job is remembered until its notes are made")

        # "the app was closed": a new opening picks up the finished recording by itself
        await pg.reload(); await pg.wait_for_timeout(6000)
        st2 = await pg.evaluate("JundRecs.all().then(l => l.map(p => ({s: p.status, text: p.text || '', job: p.heardAs?.jobId || ''})))")
        print("after reopening:", st2)
        check(len(st2) == 1 and st2[0]['text'].count('heard piece') == 3 and st2[0]['job'], "reopening the app brings back the recording the server finished, in the list of work")
        check(await pg.evaluate("document.body.dataset.screen") == "assistant", "and the screen is not taken away for it")
        # the same recording road from the ＋: heard by the server, notes from its words
        subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i", "sine=frequency=440:duration=175", "-ac", "1", "-b:a", "32k", "/tmp/jobs-app-2.mp3", "-y"], check=True)   # another file: words already heard are never asked for twice
        n = len(CALLS); await pg.evaluate("JundRecs.all().then(l => l.forEach(x => JundWork.stop(x.id)))"); await pg.wait_for_timeout(800)
        await pg.set_input_files("#px-file", "/tmp/jobs-app-2.mp3") if await pg.query_selector("#px-file") else await pg.evaluate("JundNav.openSheet()")
        if not await pg.query_selector("#work-panel"): await pg.set_input_files("#px-file", "/tmp/jobs-app-2.mp3")
        await pg.click("#wk-go"); it = None
        for _ in range(60):
            await pg.wait_for_timeout(1000); it = await pg.evaluate("JundRecs.all().then(l => l.sort((a, b) => b.created - a.created)[0]).then(x => ({s: x.status, text: x.text || '', work: !!x.work}))")
            if it["text"]: break
        jobs = await pg.evaluate("JSON.parse(localStorage.getItem('jn_srvJobs') || '{}')")
        check(it["work"] and it["text"].count("heard piece") == 3 and len(CALLS) - n >= 3 and len(jobs) >= 1, f"a recording added with the ＋ is heard by the server too ({it['s']}, {len(CALLS) - n} calls)")
        check(not errs, "no page errors " + "; ".join(errs[:2]))
        await b.close()
    srv.shutdown()

asyncio.run(main())
print("FAIL " + ", ".join(fails) if fails else "ALL PASSED"); sys.exit(1 if fails else 0)
