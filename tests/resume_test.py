"""A long recording never loses what was already heard:
- a piece whose answer is cut off (no finish) is asked again, never kept half-heard;
- a piece that keeps failing stops the job with "stopped at part N of M", and "Carry on" resumes from that piece
  (the pieces before it are not sent again);
- the finished text has every piece, in order.
Run: python3 tests/resume_test.py [http://localhost:8765/]"""
import subprocess, os, sys, asyncio, json
from playwright.async_api import async_playwright

AUDIO = "/tmp/resume-test.mp3"
if not os.path.exists(AUDIO):
    subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i", "sine=frequency=300:duration=230", "-ac", "1", "-b:a", "32k", AUDIO, "-y"], check=True)

fails = []
calls = []          # every /transcribe request, in order: what we answered
PLAN = {}           # call number → 'cut' (no finish) or 'fail' (server error)

async def srv(route):
    req = route.request
    cors = {"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-expose-headers": "x-model, retry-after"}
    if req.method == "OPTIONS": return await route.fulfill(status=204, headers=cors)
    if req.method == "GET": return await route.fulfill(status=200, headers={**cors, "content-type": "application/json"}, body='{"ok":true,"app":"mustatar","key":true}')
    if "/transcribe" not in req.url:
        ev = {"choices": [{"index": 0, "delta": {"content": "{}"}, "finish_reason": "stop"}]}
        return await route.fulfill(status=200, headers={**cors, "content-type": "text/event-stream"}, body="data: " + json.dumps(ev) + "\n\n")
    n = len(calls) + 1
    what = PLAN.get(n, "ok")
    calls.append(what)
    if what == "fail":
        return await route.fulfill(status=500, headers={**cors, "content-type": "application/json"}, body='{"error":"boom","code":"server"}')
    ev = {"choices": [{"index": 0, "delta": {"content": f"ok{n}"}, **({} if what == "cut" else {"finish_reason": "stop"})}]}
    await route.fulfill(status=200, headers={**cors, "content-type": "text/event-stream"}, body="data: " + json.dumps(ev) + "\n\n")

async def main():
    url = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/"
    async with async_playwright() as p:
        b = await p.chromium.launch(); c = await b.new_context(service_workers="block")
        await c.add_init_script("localStorage.setItem('jn_welcomed','true');localStorage.setItem('jn_opened','true');localStorage.setItem('jn_autoMake','false');localStorage.setItem('jn_autoCorrect','false');localStorage.setItem('jn_plan',JSON.stringify('test'));localStorage.setItem('jn_dailyWord','false');")
        await c.route("**/api.aladhan.com/**", lambda r: r.abort())
        await c.route("**/jund-notes-ai.dawajund.workers.dev/**", srv)
        pg = await c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(url); await pg.wait_for_timeout(1200)
        await pg.evaluate("JN.show('new')")
        # piece 1 ok (call 1); piece 2 cut off (call 2) then ok (call 3); piece 3 fails three times (calls 4–6)
        PLAN.update({2: "cut", 4: "fail", 5: "fail", 6: "fail"})
        await pg.set_input_files("#file", AUDIO)
        st = None
        for _ in range(90):
            await pg.wait_for_timeout(1000)
            st = await pg.evaluate("__jn.pending().map(p => ({s: p.status, bad: !!p.bad, at: p.stoppedAt, text: p.text || ''}))[0]")
            if st and (st["bad"] or st["text"]): break
        print("first run:", st, "calls:", calls)
        if not (st and st["bad"] and st["at"] and st["at"]["at"] == 3): fails.append("stops at part 3 with what was heard kept")
        if calls[:3] != ["ok", "cut", "ok"]: fails.append("a cut-off piece is asked again")
        if not st or "part" not in st["s"]: fails.append("says where it stopped")
        n_before = len(calls)
        btn = pg.locator("[data-act=retry]")
        if await btn.count() != 1: fails.append("a carry-on button shows")
        else:
            await btn.click()
            for _ in range(60):
                await pg.wait_for_timeout(1000)
                st = await pg.evaluate("__jn.pending().map(p => ({s: p.status, bad: !!p.bad, text: p.text || '', pieces: p.heard && p.heard.pieces}))[0]")
                if st and (st["bad"] or st["text"]): break
            print("carry on:", st, "calls:", calls)
            sent_again = len(calls) - n_before
            if not st or st["bad"] or not st["text"]: fails.append("finishes after carrying on")
            else:
                parts = st["text"].split("\n\n")
                if parts != ["ok1", "ok3", f"ok{n_before + 1}", f"ok{n_before + 2}"]: fails.append("every piece, in order: " + repr(parts))
            if sent_again != 2: fails.append(f"only the missing pieces are sent again (sent {sent_again})")
        # the saved pieces are kept on the phone until the notes are made
        keys = await pg.evaluate("new Promise(r => { const q = indexedDB.open('mustatar-heard'); q.onsuccess = () => { const t = q.result.transaction('ck').objectStore('ck').getAllKeys(); t.onsuccess = () => r(t.result); }; })")
        print("saved pieces:", keys)
        if not keys: fails.append("progress saved on the phone")
        if errs: fails.append("page errors: " + "; ".join(errs[:2]))
        await b.close()

asyncio.run(main())
print("FAIL " + ", ".join(fails) if fails else "ALL PASSED"); sys.exit(1 if fails else 0)
