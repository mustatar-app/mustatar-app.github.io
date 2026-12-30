import asyncio, json, re, sys, os
sys.path.insert(0, os.path.dirname(__file__))
from ai_exam import ask_server
from playwright.async_api import async_playwright
C = [("en","رايت عينا في القريه وكان الناس يشربون منها"),("en","رأيت عينا في المدينة أمس"),("en","هذا الرجل خفيف الدم وكلامه على راسي"),("en","انا ذاهب الى المدرسه غدا ان شاء الله وساقابل المدرسين"),
     ("ar","I saw her duck near the bank"),("ar","He dont knows how to light the way"),("ar","You are late. Bring the book with you."),("ar","Break a leg tomorrow, my friend!"),
     ("en","من حاسب نفسه في الدنيا خف حسابه"),("en","ضرب المدير موعدا للاجتماع ثم ضرب مثلا"),("ur","العلم بلا عمل كالشجر بلا ثمر"),("en","قال لي شيخي: إن مع العسر يسرا فاصبر")]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        c = await b.new_context(service_workers="block"); await c.add_init_script("localStorage.jn_welcomed='true';localStorage.jn_opened='true';localStorage.jn_uiLang='\"en\"';localStorage.jn_dailyWord='false'")
        await c.route(re.compile(r"^https?://(?!localhost)"), lambda r: r.abort()); pg = await c.new_page(); calls = []
        async def ask(body): a = await asyncio.to_thread(ask_server, body); calls.append((a["model"], round(a["secs"],1), a.get("err",""))); return a
        await pg.expose_function("__ask", ask); await pg.goto("http://localhost:8765/"); await pg.wait_for_function("window.JundTranslate && JundLater.all")
        await pg.evaluate("JN.callServer = async o => { const a = await __ask({ system: o.system, user: o.user, maxTokens: o.maxTokens, careful: !!o.careful }); if (!a.ok) throw new Error(a.err); return a; }; 1")
        async def done(): await pg.wait_for_function("!document.querySelector('#tl-go').disabled && document.querySelector('#tl-out').children.length", timeout=150000)
        async def show(t): print(t, json.dumps(await pg.evaluate("({ tr: document.querySelector('#tl-tr .tl-t')?.innerText, err: document.querySelector('.tl-err')?.innerText, fix: document.querySelector('#tl-fix .kp-fixv')?.innerHTML, mean: [...document.querySelectorAll('.tl-w')].map(w => [w.querySelector('.tl-word').innerText, ...[...w.querySelectorAll('.tl-o:not(.tl-other)')].map(o => o.innerText.replace(/\\n+/g, ' | '))]) })"), ensure_ascii=False, indent=1), calls, flush=True); calls.clear()
        for to, t in C:
            await pg.evaluate("([to, t]) => { localStorage.jn_trTo = JSON.stringify(to); JundTranslate.open({ text: t }); }", [to, t]); await done(); await show(f"\n### [{to}] {t}\n")
            o = pg.locator("#tl-mean .tl-o[data-k='1']")
            if await o.count(): await o.first.click(); await pg.wait_for_timeout(100); await done(); await show("   -> second meaning")
            await asyncio.sleep(9)
        await b.close()
asyncio.run(main())
