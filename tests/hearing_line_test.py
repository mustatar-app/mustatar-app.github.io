"""After Groq's cut of 14 December 2026: a person who meets the end of the day's free AI is told the truth and the hour it starts
again, and the owner's page counts against what Groq really gives now (not 8 hours for each Whisper any more)."""
import asyncio, json, sys
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/"
NOW = "2026-12-24T22:10:00+03:00"
bad = []
def ok(c, what, got=""): print(("PASS " if c else "FAIL ") + what + (f"  — {got}" if not c else "")); (None if c else bad.append(what))
HEAD = {"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "content-type": "application/json"}
FREE = dict(cfNeurons=10000, groqAudioSec=14400, groqHearReq=200, groqWriteReq=300)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for lang in ("ar", "en"):
            c = await b.new_context(viewport=dict(width=360, height=800), is_mobile=True, has_touch=True, service_workers="block", timezone_id="Asia/Riyadh")
            await c.add_init_script("for (const [k, v] of Object.entries(%s)) localStorage.setItem('jn_' + k, JSON.stringify(v));" % json.dumps(dict(welcomed=True, opened=True, uiLang=lang, dailyWord=False, ownerCode="TEST")))
            pg = await c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
            async def full(r): await r.fulfill(status=204 if r.request.method == "OPTIONS" else 429, headers=HEAD, body="" if r.request.method == "OPTIONS" else json.dumps(dict(code="quota", retryAfter=17400, status=429)))
            await c.route("**/write", full); await c.route("**/transcribe*", full)
            async def owner(r):
                path = r.request.url.split("/owner/")[-1]
                await r.fulfill(status=200, headers=HEAD, body=json.dumps(dict(items=[]) if path == "reports" else dict(rows=[dict(day="2026-12-24", k=k, n=n) for k, n in {"groq.audio_sec": 7200, "groq.hear_req": 150, "groq.write_req": 30, "cf.neurons": 2500, "hear.groq": 150}.items()], brake=dict(cfLimit=9500, paid=False), free=FREE, sources=dict(cloudflare=True, groq=True, claude=True))))
            await c.route("**/owner/**", owner)
            await pg.clock.install(time=NOW); await pg.goto(BASE); await pg.wait_for_function("window.JundReport && window.JundAssistant"); await pg.clock.run_for(1200)
            await pg.fill("#as-text", "كيف حالك اليوم يا مستطر؟" if lang == "ar" else "How should I begin my evening?"); await pg.click("#as-send")
            for _ in range(40):
                await pg.clock.run_for(500); await pg.wait_for_timeout(30)
                if not await pg.evaluate("document.querySelector('#as-send').disabled"): break
            r = await pg.evaluate("(JSON.parse(localStorage.jn_assistantLog || '[]').filter(m => m.who !== 'me').at(-1) || {}).text || ''")
            ok(("٣:٠٠" in r and "محفوظ" in r and "مشتركة" in r) if lang == "ar" else ("3:00" in r and "everyone shares" in r and "saved" in r), f"{lang}: the day is full: he is told why, that his work is kept, and the hour it starts again", r)
            ok(await pg.input_value("#as-text") != "", "his words are still in the box")
            await pg.evaluate("JundReport.owner()"); await pg.wait_for_selector(".ow-bar"); t = await pg.inner_text(".ow-body"); num = (lambda s: s) if lang == "en" else (lambda s: s.translate(str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩")))
            ok(num("120") + " / " + num("240") in t and num("150") + " / " + num("200") in t and num("30") + " / " + num("300") in t and num("960") not in t, f"{lang}: the owner sees 240 minutes, 200 pieces and 300 answers, as Groq gives them now", t[:700])
            w = await pg.evaluate("[document.documentElement.scrollWidth, innerWidth]"); ok(w[0] <= w[1], "nothing is wider than the phone", w); await pg.screenshot(path=f"/tmp/owner-{lang}.png")
            ok(not errs, "no page errors", errs[:2]); await c.close()
        await b.close()
    print("ALL PASSED" if not bad else f"FAILED: {bad}"); sys.exit(1 if bad else 0)
asyncio.run(main())
