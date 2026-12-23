"""The owner's three pictures of 23 December 2026: "My all classes are over… remove them from the timetable".
The AI stumbled three times and he was only told that it could not finish; then the lessons were hidden for two weeks and he
was told that they were removed. Now: another AI is asked by itself, the lessons really leave, and the words are true."""
import asyncio, json, sys, datetime as dt
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/"
NOW = "2026-12-23T14:01:00+03:00"
HIS = "My all classes are over and I'm done with it....so you can now remove them from the timetable"
EV = [dict(id=f"c{i}", title=t, type="class", date=d, time=h, repeat="weekly", remind=30, notes="") for i, (t, d, h) in enumerate([("درس الفقه", "2026-12-20", "08:00"), ("Tawhid", "2026-12-22", "16:00"), ("النحو", "2026-12-23", "17:00"), ("Hadith", "2026-12-24", "09:00")])]
EV += [dict(id="t1", title="Call the bank", type="task", date="2026-12-24", time="11:00", repeat="none", remind=30, notes=""), dict(id="h1", title="Gym", type="task", date="2026-12-21", time="18:00", repeat="weekly", remind=-1, notes="")]
bad = []
def ok(c, what, got=""): print(("PASS " if c else "FAIL ") + what + (f"  — {got}" if not c else "")); (None if c else bad.append(what))
say = lambda reply, *acts: json.dumps(dict(reply=reply, actions=list(acts)), ensure_ascii=False)
good = lambda text: "data: " + json.dumps(dict(choices=[dict(index=0, delta=dict(content=text), finish_reason="stop")]), ensure_ascii=False) + "\n\ndata: [DONE]\n\n"
# what Groq sends when its own check of the answer's shape fails, in the middle of the stream
stumble = "data: " + json.dumps(dict(choices=[dict(index=0, delta=dict(content='{"reply": "I have'))])) + "\n\ndata: " + json.dumps(dict(error=dict(message="Failed to validate JSON. Please adjust your prompt. See 'failed_generation' for more details.", type="invalid_request_error", code="json_validate_failed", failed_generation='{"reply": "I have removed", "actions": [{"do": "off" }'))) + "\n\n"
refused = "data: " + json.dumps(dict(error=dict(message="tool call validation failed", type="invalid_request_error", code="tool_use_failed"))) + "\n\n"
OFF = dict(do="off", **{"from": "2026-12-23", "to": "2027-01-06"}, title="")
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        async def app(lang="en", answers=()):
            c = await b.new_context(viewport=dict(width=412, height=892), is_mobile=True, has_touch=True, service_workers="block", timezone_id="Asia/Riyadh")
            seed = dict(welcomed=True, opened=True, uiLang=lang, dailyWord=False, events=EV)
            await c.add_init_script("if (!sessionStorage.x) { sessionStorage.x = 1; for (const [k, v] of Object.entries(%s)) localStorage.setItem('jn_' + k, JSON.stringify(v)); }" % json.dumps(seed, ensure_ascii=False))
            pg = await c.new_page(); pg.asked = []; pg.errs = []; pg.on("pageerror", lambda e: pg.errs.append(str(e))); left = list(answers)
            async def write(r):
                if r.request.method == "OPTIONS": return await r.fulfill(status=204, headers={"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*"})
                pg.asked.append(json.loads(r.request.post_data)); a = left.pop(0) if left else refused
                if isinstance(a, int): return await r.fulfill(status=a, headers={"access-control-allow-origin": "*", "content-type": "application/json"}, body=json.dumps(dict(code="ai_busy", status=a)))
                await r.fulfill(status=200, headers={"access-control-allow-origin": "*", "content-type": "text/event-stream"}, body=a)
            await c.route("**/write", write); await pg.clock.install(time=NOW); await pg.goto(BASE); await pg.wait_for_function("window.JundAssistant && window.JundCal && window.JundBrain"); await pg.clock.run_for(1500)
            have = await pg.evaluate("JundCal.events().length")
            if have != len(EV): await pg.evaluate("ev => { const l = JundCal.events(); l.splice(0, l.length, ...ev); JundCal.save(); }", EV)
            return c, pg
        async def send(pg, text, answer=None):
            await pg.fill("#as-text", text); await pg.click("#as-send")
            for _ in range(60):
                await pg.clock.run_for(250); await pg.wait_for_timeout(40)
                if await pg.locator(".cf-dlg[open]").count():
                    if answer is None: return "asked"
                    pg.window = await pg.inner_text(".cf-dlg[open]"); await pg.click(f".cf-dlg [data-v='{answer}']")
                if not await pg.evaluate("document.querySelector('#as-send').disabled"): break
            return await pg.evaluate("(JSON.parse(localStorage.jn_assistantLog || '[]').filter(m => m.who !== 'me').at(-1) || {}).text || ''")
        weekly = "JundCal.events().filter(e => e.repeat === 'weekly' && e.type === 'class').length"
        shown = "['2026-12-23','2026-12-27','2027-01-07','2027-01-10','2027-03-02'].reduce((n, d) => n + JundCal.on(d).filter(e => e.type === 'class').length, 0)"
        # ---- the very thing he met: the first AI stumbles, the second proposes to hide them and says "removed"
        c, pg = await app("en", [stumble, good(say("I understand. I have removed all your recurring lessons from the timetable.", OFF))]); r = await send(pg, HIS, "1")
        ok("could not finish" not in r and "✗" not in r and len(pg.asked) == 2, "an AI that stumbles is not shown to him: the other one is asked", [r, len(pg.asked)])
        ok(len(pg.asked) == 2 and bool(pg.asked[0].get("careful")) != bool(pg.asked[1].get("careful")), "and it really is the other AI", [x.get("careful") for x in pg.asked])
        ok(all(x in pg.window for x in ("درس الفقه", "Tawhid", "النحو", "Hadith")) and "Gym" not in pg.window and "bank" not in pg.window, "he is asked once, with every lesson named and nothing else", pg.window)
        ok(await pg.evaluate(weekly) == 0 and await pg.evaluate(shown) == 0, "all weekly lessons are gone, also in January and March", await pg.evaluate("JundCal.events()"))
        ok(await pg.evaluate("JundCal.daysOff().length") == 0 and sorted(await pg.evaluate("JundCal.events().map(e => e.id)")) == ["h1", "t1"], "nothing is only hidden, and his other things stand")
        ok("removed" in r and "hidden" not in r.lower(), "the answer says what was done", r)
        await pg.click(".tst-act"); ok(await pg.evaluate(weekly) == 4, "Undo brings them back"); ok(not pg.errs, "no page errors", pg.errs[:2]); await c.close()
        # ---- he says no in the window: nothing changes and nothing is claimed
        c, pg = await app("en", [good(say("I have removed all your lessons.", dict(do="end", what="lessons")))]); r = await send(pg, HIS, "0"); ok(await pg.evaluate(weekly) == 4 and "removed" not in r.lower() and "nothing" in r.lower(), "he says no: all stands, and the answer says so", r); await c.close()
        # ---- Arabic, and the AI names only one of them
        c, pg = await app("ar", [good(say("حذفت درس الفقه.", dict(do="delete", id="c0")))]); r = await send(pg, "انتهت الدروس، احذفها كلها من الجدول", "1"); ok(await pg.evaluate(weekly) == 0 and "حذف" in r, "in Arabic too, and none is forgotten", r); await c.close()
        # ---- one lesson that is over takes only itself
        c, pg = await app("en", [good(say("Tawhid is off your timetable.", dict(do="delete", id="c1")))]); r = await send(pg, "Tawhid class is finished, remove it", "1"); ok(await pg.evaluate("JundCal.events().filter(e => e.type === 'class').map(e => e.id).join()") == "c0,c2,c3", "one lesson that is over takes only itself", r); await c.close()
        # ---- a holiday stays a holiday, and is never called "removed"
        c, pg = await app("en", [good(say("I have removed your lessons for this week.", dict(OFF, to="2026-12-26")))]); r = await send(pg, "I will travel until Saturday, cancel my lessons"); ok(await pg.evaluate(weekly) == 4 and await pg.evaluate("JundCal.daysOff().length") == 1 and "hidden" in r and "27 December" in r, "a holiday only hides them, and he is told when they come back", r); await c.close()
        # ---- other ways to stumble; and when every AI fails, his words are not lost
        for name, first in (("refused in the stream", refused), ("busy", 502)):
            c, pg = await app("en", [first, good(say("Hello. How can I help?"))]); r = await send(pg, "Tell me something good to start my afternoon"); ok(r.startswith("Hello"), f"{name}: the other AI answers", r); await c.close()
        c, pg = await app("en", [stumble, stumble, stumble]); r = await send(pg, HIS); ok(len(pg.asked) == 3 and "again" in r and await pg.input_value("#as-text") == HIS, "every AI fails: he is told to send again, and his words are in the box", [r, len(pg.asked)]); ok(await pg.evaluate(weekly) == 4, "and nothing was changed"); await c.close()
        await b.close()
    print("ALL PASSED" if not bad else f"FAILED: {bad}"); sys.exit(1 if bad else 0)
asyncio.run(main())
