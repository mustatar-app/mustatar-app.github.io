"""The app tells the truth about work in progress: what stopped when the app was closed says so (not "transcribing now" for
ever), a YouTube video goes on from the part it reached, as the same job, and the assistant is told the real state.
Run: python3 -m http.server 8765 in the repo, then: python3 tests/work_now_test.py http://localhost:8765/"""
import asyncio, json, sys
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/"
YT = "https://www.youtube.com/watch?v=abcdefghijk"
fails, asked, asks = [], [], []
state = {"hang_at": 900, "held": []}
def check(ok, msg):
    print(("PASS " if ok else "FAIL ") + msg)
    if not ok: fails.append(msg)

async def srv(route):
    req = route.request; cors = {"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-expose-headers": "x-model, retry-after"}
    ev = lambda t: "data: " + json.dumps({"choices": [{"index": 0, "delta": {"content": t}, "finish_reason": "stop"}]}) + "\n\ndata: [DONE]\n\n"
    if req.method == "OPTIONS": return await route.fulfill(status=204, headers=cors)
    if "/ytmeta" in req.url: return await route.fulfill(status=200, headers={**cors, "content-type": "application/json"}, body='{"title":"A talk on patience"}')
    if req.method == "GET": return await route.fulfill(status=200, headers={**cors, "content-type": "application/json"}, body='{"ok":true,"app":"mustatar","key":true}')
    sse = {**cors, "content-type": "text/event-stream"}
    if "/youtube" in req.url:
        start = json.loads(req.post_data)["start"]; asked.append(start)
        if start == state["hang_at"]: state["held"].append(route); return   # the answer never comes: the app is closed meanwhile
        return await route.fulfill(status=200, headers=sse, body=ev(f"words heard from minute {start // 60}." + (" [[END]]" if start >= 1800 else "")))
    if "/write" in req.url: asks.append(req.post_data or "")
    await route.fulfill(status=200, headers=sse, body=ev(json.dumps({"reply": "Fine.", "actions": []})))

JOBS = """new Promise(r => { const q = indexedDB.open('mustatar-tx', 1); q.onsuccess = () => { const g = q.result.transaction('items').objectStore('items').getAll(); g.onsuccess = () => r(g.result.map(x => [x.kind, x.status, x.text || ''])); }; })"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); c = await b.new_context(viewport={"width": 390, "height": 844}, service_workers="block")
        await c.add_init_script("for (const [k, v] of Object.entries({ welcomed: true, opened: true, autoCorrect: false, autoMake: false, adult18: true })) localStorage.setItem('jn_' + k, JSON.stringify(v));")
        await c.route("**/api.aladhan.com/**", lambda r: r.abort()); await c.route("**/*.workers.dev/**", srv)
        pg = await c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        async def go(): await pg.goto(BASE); await pg.wait_for_timeout(1200)
        async def ask(t):
            await pg.evaluate("JN.show('assistant')"); await pg.fill("#as-text", t); await pg.click("#as-send"); await pg.wait_for_timeout(1200); return asks[-1] if asks else ""
        now = lambda body: json.loads(body)["user"].split("WORK NOW", 1)[1].split("ALL LESSONS")[0] if "WORK NOW" in body else ""
        await go()
        check("nothing is being worked on" in now(await ask("are you done?")), "nothing running: the assistant is told so")
        await pg.evaluate("u => JN.startYouTube(u)", YT); await pg.wait_for_timeout(2500)
        check(asked == [0, 900], f"the video is heard part by part ({asked})")
        w = now(await ask("is it done?")); check("working now" in w and "on the phone" in w and "minutes 15" in w, f"while it works the assistant knows the step ({w.strip()[:200]!r})")
        # the app is closed in the middle
        await go(); j = await pg.evaluate(JOBS)
        check([x[:2] for x in j] == [["youtube", "stopped"]], f"opened again: the job says it stopped, not 'working' ({[x[:2] for x in j]})")
        # it goes on by itself (one_plus_test); here the person stops it
        await pg.wait_for_timeout(700); await pg.evaluate("JundRecs.all().then(l => JundWork.stop(l[0].id))"); await pg.wait_for_timeout(600)
        check("STOPPED" in now(await ask("what happened to my video?")), "the assistant is told that it stopped")
        await pg.evaluate("JN.show('recordings'); JundRecs.open()"); await pg.wait_for_timeout(500)
        await pg.click(".rx-head"); await pg.wait_for_timeout(200)
        t = await pg.inner_text(".rx"); check("carry on" in t.lower() and "What was heard is kept" in t, f"Recordings offers to carry on ({t[:120]!r})")
        state["hang_at"] = -1; asked.clear()
        await pg.click('.rx [data-act="again"]'); await pg.wait_for_timeout(3000); j = await pg.evaluate(JOBS)
        check(asked == [900, 1800], f"it goes on from the part it had reached ({asked})")
        check(len(j) == 1 and j[0][1] == "done" and all(f"minute {m}" in j[0][2] for m in (0, 15, 30)), f"one job, with all the words ({j})")
        w = now(await ask("ok?")); check("transcribed" in w and "notes saved" in w, f"finished: the assistant knows ({w.strip()[:120]!r})")
        check(not errs, f"no page errors {errs[:2]}")
        for r in state["held"]:
            try: await r.abort()
            except Exception: pass
        await b.close()
    print("\nALL PASSED" if not fails else f"\n{len(fails)} FAILED"); sys.exit(1 if fails else 0)
asyncio.run(main())
