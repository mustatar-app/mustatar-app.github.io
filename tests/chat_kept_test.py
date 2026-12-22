"""The chat and its work are kept when the app is closed and opened again:
- opened again soon: the same chat is on screen; "Today" shows the Today page, with the chat one tap away;
- opened after hours: a fresh page, the last chat one tap away for a day (and in the ☰ list);
- closed while an answer was being written: the question is not lost, and "Carry on" answers it;
- "Today" works while the assistant is busy (it used to do nothing);
- closed in the middle of a recording: the work goes on by itself, without sending the heard parts again.
Run: python3 tests/chat_kept_test.py [http://localhost:8765/]"""
import asyncio, json, os, subprocess, sys
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/"
AUDIO = "/tmp/chat-rec-test.mp3"
if not os.path.exists(AUDIO):
    subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i", "sine=frequency=300:duration=150", "-ac", "1", "-b:a", "32k", AUDIO, "-y"], check=True)
fails = []
def check(ok, msg):
    print(("PASS " if ok else "FAIL ") + msg, flush=True)
    if not ok: fails.append(msg)

NOTES = json.dumps({"title": "Lesson one", "subtitle": "Patience", "sections": [{"heading": "Main points", "blocks": [{"t": "list", "title": "Points", "items": ["Patience is rewarded", "Prayer steadies the heart"], "ordered": False}]}],
    "mnemonics": [], "tasks": [], "mindmap": [], "report": {"inferred": [], "left_out": [], "maybe_wrong": [], "added": []}})
state = {"answer": "json", "hang": False, "hang_piece": 0, "pieces": 0}

async def srv(route):
    req = route.request
    cors = {"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-expose-headers": "x-model, retry-after"}
    ev = lambda t: "data: " + json.dumps({"choices": [{"index": 0, "delta": {"content": t}, "finish_reason": "stop"}]}) + "\n\ndata: [DONE]\n\n"
    try:
        if req.method == "OPTIONS": return await route.fulfill(status=204, headers=cors)
        if req.method == "GET": return await route.fulfill(status=200, headers={**cors, "content-type": "application/json"}, body='{"ok":true,"app":"mustatar","key":true}')
        sse = {**cors, "content-type": "text/event-stream"}
        if "/transcribe" in req.url:
            state["pieces"] += 1; n = state["pieces"]
            if n == state["hang_piece"]: await asyncio.sleep(60)
            return await route.fulfill(status=200, headers=sse, body=ev(f"heard piece {n} of the lesson about patience and prayer."))
        if state["hang"]: await asyncio.sleep(state["hang"])
        body = NOTES if state["answer"] == "notes" else json.dumps({"reply": "Here is the answer.", "actions": []})
        await route.fulfill(status=200, headers=sse, body=ev(body))
    except Exception: pass   # the page was closed meanwhile

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        c = await b.new_context(viewport={"width": 390, "height": 844}, service_workers="block")
        await c.add_init_script("localStorage.setItem('jn_welcomed','true');localStorage.setItem('jn_opened','true');localStorage.setItem('jn_autoCorrect','false');")
        await c.route("**/api.aladhan.com/**", lambda r: r.abort())
        await c.route("**/jund-notes-ai.dawajund.workers.dev/**", srv)
        async def audio(r): await r.fulfill(status=200, headers={"content-type": "audio/mpeg"}, body=open(AUDIO, "rb").read())
        await c.route("**/__test-audio.mp3", audio)
        pg = await c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        async def go(): await pg.goto(BASE + "?view=assistant"); await pg.wait_for_timeout(1300)
        talking = "document.body.classList.contains('as-talking')"
        row = "(() => { const r = document.querySelector('#as-goon'); return r && r.offsetParent ? r.innerText.replace(/\\n/g, ' ') : ''; })()"
        await go()
        await pg.fill("#as-text", "What is patience?"); await pg.click("#as-send"); await pg.wait_for_timeout(1500)
        check("Here is the answer" in await pg.inner_text("#as-log"), "a question is answered")
        await go()
        check(await pg.evaluate(talking) and "What is patience?" in await pg.inner_text("#as-log"), "opened again soon: the same chat is on screen")
        await pg.click('.tabbar [data-nav="assistant"]'); await pg.wait_for_timeout(400)
        r = await pg.evaluate(row)
        check(not await pg.evaluate(talking) and "Continue the chat" in r and "patience" in r, f"Today shows the Today page, the chat one tap away ({r})")
        await pg.click("#as-goon"); await pg.wait_for_timeout(300)
        check(await pg.evaluate(talking) and "Here is the answer" in await pg.inner_text("#as-log"), "tapping it goes back into the chat")
        # hours later: a fresh page with the chat one tap away; two days later: only in the list
        for hours, want in ((5, True), (49, False)):
            await pg.evaluate("h => { const l = JSON.parse(localStorage.getItem('jn_chats')); l.forEach(x => x.t = Date.now() - h * 3600e3); localStorage.setItem('jn_chats', JSON.stringify(l)); }", hours)
            await go(); r = await pg.evaluate(row)
            check(not await pg.evaluate(talking) and bool(r) == want, f"{hours} hours later: a fresh page, the last chat {'one tap away' if want else 'only in the list'} ({r!r})")
        check(await pg.evaluate("JundAssistant.chats().some(x => x.title.includes('patience'))"), "the chat is still in the ☰ list")
        # a chat kept by an older version, not in the list yet: its last message tells when it was
        for hours, same in ((1, True), (30, False)):
            await pg.evaluate("""h => { const t = Date.now() - h * 3600e3; localStorage.setItem('jn_chatId', '"cOlder' + h + '"');
                localStorage.setItem('jn_assistantLog', JSON.stringify([{ who: 'me', text: 'What is sincerity?', t }, { who: 'ai', text: 'Doing it for Allah.', t }])); }""", hours)
            await go()
            check(await pg.evaluate(talking) == same and await pg.evaluate("JundAssistant.chats().filter(x => x.title.includes('sincerity')).length") == (1 if same else 2),
                  f"a chat from an older version, {hours} hours old: {'goes on' if same else 'a fresh page, the chat kept in the list'}")
        # closed while the answer was being written
        state["hang"] = 60
        await pg.fill("#as-text", "Explain gratitude to me"); await pg.click("#as-send"); await pg.wait_for_timeout(900)
        await pg.click('.tabbar [data-nav="assistant"]'); await pg.wait_for_timeout(300)
        r = await pg.evaluate(row)
        check(not await pg.evaluate(talking) and "Working on it" in r, f"Today works while the assistant is busy ({r})")
        state["hang"] = False
        await go()
        t = await pg.inner_text("#as-log")
        check("Explain gratitude to me" in t and "closed before this was finished" in t, "closed while answering: the question is not lost")
        await pg.click(".as-carry"); await pg.wait_for_timeout(1500)
        t = await pg.inner_text("#as-log")
        check("Here is the answer" in t and t.count("Explain gratitude to me") == 1 and "closed before" not in t, "Carry on answers it, once")
        # an answer that finishes while he is on Today's page
        state["hang"] = 1.2
        await pg.fill("#as-text", "And trust?"); await pg.click("#as-send"); await pg.wait_for_timeout(300)
        await pg.click('.tabbar [data-nav="assistant"]'); await pg.wait_for_timeout(2200)
        r = await pg.evaluate(row); check("Ready" in r, f"when it is done the page says so ({r})")
        state["hang"] = False
        # closed in the middle of a recording
        await pg.evaluate("JundAssistant.newChat()"); state.update(answer="notes", pieces=0, hang_piece=2)
        await pg.evaluate("(async () => { const bl = await (await fetch('/__test-audio.mp3')).blob(); JundAttach.addHome([new File([bl], 'Lesson one.mp3', { type: 'audio/mpeg' })]); document.querySelector('#as-send').click(); })()")
        for _ in range(40):
            await pg.wait_for_timeout(500)
            if state["pieces"] >= 2: break
        await pg.wait_for_timeout(500); state["hang_piece"] = 0; before = state["pieces"]
        await go()
        txt = ""
        for _ in range(60):
            await pg.wait_for_timeout(500); txt = await pg.inner_text("#as-log")
            if "saved in the Library" in txt: break
        check("saved in the Library" in txt, "closed in the middle of a recording: opened again, the notes are made by themselves")
        check(before == 2 and state["pieces"] - before == 2, f"only the parts not yet heard were sent ({before} before, {state['pieces'] - before} after)")
        check(not errs, f"no page errors {errs[:2]}")
        await b.close()
    print(f"\n{'ALL PASSED' if not fails else str(len(fails)) + ' FAILED'}")
    sys.exit(1 if fails else 0)
asyncio.run(main())
