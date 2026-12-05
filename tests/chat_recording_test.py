"""A recording added in the chat becomes notes right there (no separate New notes screen):
- the chat hears it piece by piece, then writes the notes and shows them as saved in the Library;
- if a piece keeps failing, it says where it stopped and offers to carry on; carrying on does not send the
  pieces already heard again.
Run: python3 tests/chat_recording_test.py [http://localhost:8765/]"""
import subprocess, os, sys, asyncio, json
from playwright.async_api import async_playwright

AUDIO = "/tmp/chat-rec-test.mp3"
if not os.path.exists(AUDIO):
    subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i", "sine=frequency=300:duration=150", "-ac", "1", "-b:a", "32k", AUDIO, "-y"], check=True)

fails = []
calls = []
PLAN = {}
NOTES = json.dumps({"title": "Lesson one", "subtitle": "Patience and prayer",
    "sections": [{"heading": "Main points", "blocks": [{"t": "list", "title": "Points", "items": ["Patience is rewarded", "Prayer keeps the heart steady"], "ordered": False}]}],
    "mnemonics": [], "tasks": [], "mindmap": [], "report": {"inferred": [], "left_out": [], "maybe_wrong": [], "added": []}})

def check(ok, msg):
    print(("PASS " if ok else "FAIL ") + msg, flush=True)
    if not ok: fails.append(msg)

async def srv(route):
    req = route.request
    cors = {"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-expose-headers": "x-model, retry-after"}
    if req.method == "OPTIONS": return await route.fulfill(status=204, headers=cors)
    if req.method == "GET": return await route.fulfill(status=200, headers={**cors, "content-type": "application/json"}, body='{"ok":true,"app":"mustatar","key":true}')
    if "/transcribe" not in req.url:
        ev = {"choices": [{"index": 0, "delta": {"content": NOTES}, "finish_reason": "stop"}]}
        return await route.fulfill(status=200, headers={**cors, "content-type": "text/event-stream"}, body="data: " + json.dumps(ev) + "\n\ndata: [DONE]\n\n")
    n = len(calls) + 1
    what = PLAN.get(n, "ok"); calls.append(what)
    if what == "fail":
        return await route.fulfill(status=500, headers={**cors, "content-type": "application/json"}, body='{"error":"boom","code":"server"}')
    ev = {"choices": [{"index": 0, "delta": {"content": f"heard piece {n} of the lesson about patience and prayer."}, "finish_reason": "stop"}]}
    await route.fulfill(status=200, headers={**cors, "content-type": "text/event-stream"}, body="data: " + json.dumps(ev) + "\n\n")

async def audio(route):
    await route.fulfill(status=200, headers={"content-type": "audio/mpeg"}, body=open(AUDIO, "rb").read())

async def last_ai(pg):
    return await pg.evaluate("(() => { const l = JSON.parse(localStorage.getItem('jn_assistantLog') || '[]'); const m = [...document.querySelectorAll('#as-log .msg.ai')].pop(); return m ? m.innerText : ''; })()")

async def main():
    url = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/"
    async with async_playwright() as p:
        b = await p.chromium.launch(); c = await b.new_context(service_workers="block")
        await c.add_init_script("localStorage.setItem('jn_welcomed','true');localStorage.setItem('jn_opened','true');localStorage.setItem('jn_autoCorrect','false');")
        await c.route("**/api.aladhan.com/**", lambda r: r.abort())
        await c.route("**/jund-notes-ai.dawajund.workers.dev/**", srv)
        await c.route("**/__test-audio.mp3", audio)
        pg = await c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(url + "?view=assistant"); await pg.wait_for_timeout(1500)
        add = "(async () => { const bl = await (await fetch('/__test-audio.mp3')).blob(); JundAttach.addHome([new File([bl], 'Lesson one.mp3', { type: 'audio/mpeg' })]); document.querySelector('#as-send').click(); return 1; })()"
        # 1. piece 2 keeps failing: it stops at part 2, keeps part 1, and offers to carry on
        PLAN.update({2: "fail", 3: "fail", 4: "fail"})
        await pg.evaluate(add)
        txt = ""
        for _ in range(60):
            await pg.wait_for_timeout(1000)
            txt = await last_ai(pg)
            if "✗" in txt or "Library" in txt: break
        print("first:", txt.replace("\n", " | ")[:300], calls)
        check("2" in txt and ("stopped" in txt or "part" in txt), "a recording that stops says where it stopped")
        heard_before = len([x for x in calls if x == "ok"])
        retry = pg.locator("#as-log [data-retry-notes], #as-log .retry-notes, #as-log button:has-text('Retry')")
        check(await retry.count() >= 1, "it offers to carry on")
        n0 = len(calls)
        if await retry.count():
            await retry.first.click()
            for _ in range(60):
                await pg.wait_for_timeout(1000)
                txt = await last_ai(pg)
                if "Library" in txt or (len(calls) > n0 and "✗" in txt and "working" not in txt): break
            print("second:", txt.replace("\n", " | ")[:300], calls)
            check("Library" in txt, "carrying on finishes the notes")
            check(calls[n0:n0 + 1] == ["ok"] and heard_before == 1, f"the piece already heard is not sent again ({calls})")
        n = await pg.evaluate("JN.lessons ? JN.lessons().length : (JSON.parse(localStorage.getItem('jn_lessons') || '[]')).length")
        print("lessons:", n)
        check(not await pg.evaluate("!document.querySelector('#screen-new').hidden"), "it stayed in the chat (the New notes screen did not open)")
        check(not errs, f"no page errors {errs[:2]}")
        await b.close()
    print(f"\n{'ALL PASSED' if not fails else str(len(fails)) + ' FAILED'}")
    sys.exit(1 if fails else 0)
asyncio.run(main())
