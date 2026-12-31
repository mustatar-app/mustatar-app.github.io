"""How work is shown in the chat (his message of 31 December): real steps in plain words and the time, never "4259 characters"; the
arrow opens them; no line runs across the top of the screen; another chat can be opened meanwhile: a dot marks the chat that is being
worked on, and its answer lands there.
python3 -m http.server 8765 in the repo, then: python3 tests/progress_test.py http://localhost:8765/ [folder for pictures]"""
import asyncio, sys
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/"
OUT = sys.argv[2] if len(sys.argv) > 2 else ""
fails = []
def check(ok, msg):
    print(("PASS " if ok else "FAIL ") + msg, flush=True)
    if not ok: fails.append(msg)
NOW = "document.querySelector('.msg.working .ws-now')?.textContent || ''"
MOCK = """([reply, q]) => JundLater.ready.then(() => {
  window.__steps = null; const enc = new TextEncoder();
  JN.serverFetch = async (p, i) => { window.__body = JSON.parse(i.body); return new Response(new ReadableStream({ start(c) { window.__say = o => c.enqueue(enc.encode(JSON.stringify(o) + '\\n')); window.__end = () => c.close(); } }), { status: 200, headers: { 'content-type': 'application/x-ndjson' } }); };
  JN.callServer = async () => ({ stop: 'STOP', text: JSON.stringify({ reply, actions: [{ do: 'research', q }] }) }); })"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for lang, theme, ask, reply, sr, wr, city, secs in (("en", "mustatar-night", "Make me a complete guide to Abha with hotel prices", "I am looking it up.", "Searching", "Writing", "Abha hotels", "s"), ("ar", "mustatar-day", "اعمل لي دليلًا كاملًا لأبها مع أسعار الفنادق", "أبحث عنها.", "أبحث", "أكتب", "فنادق أبها", "ث")):
            c = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, service_workers="block")
            await c.add_init_script("if (!sessionStorage.x) { sessionStorage.x = 1; for (const [k, v] of Object.entries({ welcomed: true, opened: true, designV: 2, dailyWord: false, uiLang: '%s', theme: '%s' })) localStorage.setItem('jn_' + k, JSON.stringify(v)); }" % (lang, theme))
            pg = await c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e))); await pg.goto(BASE); await pg.wait_for_timeout(1500)
            await pg.evaluate(MOCK, [reply, "Abha hotels"]); await pg.fill("#as-text", ask); await pg.click("#as-send"); await pg.wait_for_function("!!window.__say")
            body = await pg.evaluate("__body"); check(body["steps"] is True and body["full"] is True, f"{lang}: the steps are asked for")
            await pg.evaluate("__say({ step: { start: true } })"); await pg.evaluate("x => __say({ step: { search: x } })", city); await pg.wait_for_timeout(300)
            t = await pg.evaluate(NOW); check(sr in t and city in t, f"{lang}: it says what is being searched ({t})")
            await pg.evaluate("x => { __say({ step: { found: 9 } }); __say({ step: { search: x + ' ' + x.repeat(6) } }); }", city); await pg.wait_for_timeout(3300)
            r = await pg.evaluate("(() => { const n = document.querySelector('.msg.working .ws-now'), s = document.querySelector('.msg.working summary').getBoundingClientRect(); return [n.getBoundingClientRect().height, s.right, document.querySelector('.msg.working .ws-t').textContent]; })()")
            check(r[0] < 34 and r[1] <= 390, f"{lang}: a long step stays on one line ({r})"); check(secs in r[2], f"{lang}: the time stands beside it ({r[2]})")
            check(await pg.evaluate("!document.querySelector('.net-bar') && !document.body.classList.contains('net-busy')"), f"{lang}: no line runs across the top")
            await pg.click(".msg.working summary"); await pg.wait_for_timeout(200); steps = await pg.locator(".msg.working .ws-list li").all_inner_texts()
            check(len(steps) >= 4 and any(("9 pages" in s or "٩ صفحة" in s) for s in steps), f"{lang}: the arrow opens every step ({len(steps)})")
            if OUT: await pg.screenshot(path=f"{OUT}/steps-{lang}.png")
            # another chat meanwhile
            first = await pg.evaluate("JundAssistant.currentChat()"); await pg.evaluate("JundAssistant.newChat()"); await pg.wait_for_timeout(200)
            await pg.click("#dr-open"); await pg.wait_for_timeout(400); check(await pg.locator(f'[data-c="{first}"] .dr-dot.go').count() == 1, f"{lang}: a dot marks the chat that is being worked on")
            if OUT: await pg.screenshot(path=f"{OUT}/dot-{lang}.png")
            await pg.evaluate("x => { __say({ step: { write: 'Abha' } }); __say({ text: '## Abha\\n' + x, sources: [{ title: 'Hotels', url: 'https://example.org/h' }] }); __end(); }", "SAR 415 a night. " + "The hotel is near the centre, has parking and is quiet at night. " * 4); await pg.wait_for_timeout(500)
            check(await pg.locator(f'[data-c="{first}"] .dr-dot:not(.go)').count() == 1, f"{lang}: the dot stands still when the answer waits")
            check("415" not in await pg.inner_text("#as-log"), f"{lang}: nothing falls into the other chat")
            await pg.click(f'[data-c="{first}"]'); await pg.wait_for_timeout(500); t = await pg.inner_text("#as-log"); check("415" in t and "✗" not in t, f"{lang}: the answer is in its own chat")
            check(await pg.evaluate("JundAssistant.chatState(JundAssistant.currentChat())") == "", f"{lang}: and once read, the dot is gone")
            # the PDF: the part that is being written, no counting of letters
            await pg.evaluate("""() => { window.__seen = []; new MutationObserver(() => { const x = document.querySelector('.msg.working .ws-now')?.textContent; if (x && __seen.at(-1) !== x) __seen.push(x); }).observe(document.querySelector('#as-log'), { childList: true, subtree: true, characterData: true });
              JN.callServer = async o => { const t = JSON.stringify({ title: 'Abha', body: '## Taif\\nOne line about it here.\\n\\n## Abha\\nSAR 415 a night. The hotel is near the centre, has parking and is quiet at night, and the old market is a short walk from its door.' }); for (const n of [30, 60, 90, t.length]) { o.onText?.(t.slice(0, n)); await new Promise(r => setTimeout(r, 60)); } return { stop: 'STOP', text: t }; }; }""")
            await pg.fill("#as-text", "put all of this in a pdf"); await pg.click("#as-send"); await pg.wait_for_selector(".pd-card", timeout=15000); seen = await pg.evaluate("__seen")
            check(any(wr in s and "Taif" in s for s in seen) and any("Abha" in s for s in seen) and not any("character" in s or "حرف" in s for s in seen), f"{lang}: the PDF tells the part being written ({seen})")
            check(not errs, f"{lang}: no errors {errs[:2]}"); await c.close()
        await b.close()
    print("ALL PASSED" if not fails else f"{len(fails)} FAILED: {fails}"); sys.exit(bool(fails))
asyncio.run(main())
