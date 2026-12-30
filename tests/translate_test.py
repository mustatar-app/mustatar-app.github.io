"""Translate and correct, one page (his words of 30 December: "in the same thing, translate and grammar check … show me options
to select which one do you mean the meaning"): both together, meanings to choose from, verses never touched, and its doors.
  python3 tests/translate_test.py http://localhost:8765/ [folder for pictures]"""
import asyncio, json, re, sys
from playwright.async_api import async_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/"; PICS = sys.argv[2] if len(sys.argv) > 2 else ""
bad = []
def ok(c, name, more=""):
    print(("PASS " if c else "FAIL ") + name + ("" if c else "  — " + json.dumps(more, ensure_ascii=False)[:600])); bad.extend([] if c else [name])
AI = """window.__asked = []; window.__clip = ''; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { window.__clip = t; } }, configurable: true });
window.__ai = o => { const u = JSON.parse(o.user); __asked.push({ ...u, sys: o.system, careful: o.careful });
  if (window.__fail) throw Object.assign(new Error('busy'), { code: 'ai_busy' });
  if (/عين/.test(u.text)) { const m = u.meant[0]?.meaning || ''; return { corrected: m ? u.text : 'رأيت عينًا في القرية.', translation: /spy|جاسوس/.test(m) ? 'I saw a spy in the village.' : /well|بئر/.test(m) ? 'I saw a well in the village.' : 'I saw a spring in the village.', unclear: m ? [] : [{ word: 'عينا', options: [{ m: 'نبع ماء', w: 'spring' }, { m: 'جاسوس', w: 'spy' }, { m: 'نبع ماء', w: 'spring' }] }, { word: 'not there', options: [{ m: 'a', w: 'a' }, { m: 'b', w: 'b' }] }] }; }
  if (/موعدا/.test(u.text)) return { corrected: u.text, translation: 'He set a time, then gave an example.', unclear: [{ word: 'ضرب', options: [{ m: 'حدد', w: 'set' }, { m: 'ذكر', w: 'gave' }] }] };
  if (/bank/.test(u.text)) return { corrected: 'She goes to the bank.', translation: u.to === 'Arabic' ? 'هي تذهب إلى المصرف.' : 'Elle va à la banque.', unclear: [] };
  if (/twice/.test(u.text)) return __asked.length % 2 ? { corrected: u.text, translation: 'still in English words here', unclear: [] } : { corrected: u.text, translation: 'مرة ثانية بالعربية', unclear: [] };
  return { corrected: u.text, translation: u.to === 'English' ? 'Peace be upon you.' : 'السلام عليكم', unclear: [] }; };
JN.callServer = async o => { await new Promise(r => setTimeout(r, 120)); return { text: JSON.stringify(__ai(o)) }; }; 1"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for lang, scheme in (("en", "dark"), ("ar", "light")):
            c = await b.new_context(viewport=dict(width=390, height=844), is_mobile=True, has_touch=True, service_workers="block", color_scheme=scheme, device_scale_factor=2 if PICS else 1)
            await c.add_init_script("for (const [k, v] of Object.entries(%s)) if (localStorage.getItem('jn_' + k) === null) localStorage.setItem('jn_' + k, JSON.stringify(v));" % json.dumps(dict(welcomed=True, opened=True, uiLang=lang, dailyWord=False)))
            await c.route(re.compile(r"^https?://(?!localhost|127\.0\.0\.1)"), lambda r: r.abort())
            pg = await c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
            async def shot(n):
                if PICS: await pg.wait_for_timeout(250); await pg.screenshot(path=f"{PICS}/tl-{lang}-{n}.png")
            async def answer(): await pg.wait_for_function("document.querySelector('#tl-go') && !document.querySelector('#tl-go').disabled && document.querySelector('#tl-out').children.length", timeout=20000)
            tx = lambda s: pg.inner_text(s)
            await pg.goto(URL); await pg.wait_for_function("window.JundTranslate && window.JundLater?.all"); await pg.evaluate(AI)
            # 1. from My tools: both together
            await pg.evaluate("JundHub.open('tools')"); await pg.click(".hub-row[data-k=translate]"); await pg.wait_for_timeout(200); await shot("1-empty")
            await pg.fill("#tl-in", "رايت عينا في القريه"); ok(await pg.input_value("#tl-to") == "en", f"{lang}: Arabic goes to English by itself"); await pg.click("#tl-go"); await answer(); await shot("2-result")
            ok(await tx("#tl-tr .tl-t") == "I saw a spring in the village.", f"{lang}: the translation"); ok(await pg.locator("#tl-fix ins").count() >= 2 and await pg.locator("#tl-fix del").count() >= 2, f"{lang}: and the corrections, marked, in the same answer")
            o = await pg.locator("#tl-mean .tl-o:not(.tl-other)").all_inner_texts(); ok(len(o) == 2 and "spy" in o[1] and await pg.locator("#tl-mean .tl-w").count() == 1, f"{lang}: the meanings to choose from; doubled ones and words that are not in the text are left out", o)
            # 2. another meaning
            await pg.click("#tl-mean .tl-o[data-k='1']"); await pg.wait_for_timeout(60); await answer(); await shot("3-meaning")
            m = await pg.evaluate("__asked.at(-1).meant"); ok(await tx("#tl-tr .tl-t") == "I saw a spy in the village." and "جاسوس" in m[0]["meaning"], f"{lang}: a tap on another meaning translates with it", m)
            ok(await pg.get_attribute("#tl-mean .tl-o[data-k='1']", "aria-pressed") == "true" and await pg.locator("#tl-mean .tl-o:not(.tl-other)").count() == 2, f"{lang}: the choices stay, and he can change his mind"); ok(await pg.locator("#tl-fix ins").count() >= 2, f"{lang}: and the corrections stay as they were")
            await pg.click(".tl-other"); await pg.fill(".tl-own input", "بئر"); await pg.click(".tl-own button"); await pg.wait_for_timeout(60); await answer()
            ok(await tx("#tl-tr .tl-t") == "I saw a well in the village." and await pg.evaluate("__asked.at(-1).meant.length") == 1, f"{lang}: a meaning in his own words")
            await pg.click("#tl-c1"); ok(await pg.evaluate("__clip") == "I saw a well in the village.", f"{lang}: copied clean"); await pg.click("#tl-u2"); ok(await pg.input_value("#tl-in") == "رأيت عينًا في القرية." and await pg.locator(".tl-ok").count() == 1, f"{lang}: the correction goes into his text")
            # 3. languages: English to Arabic by itself; another language is asked for and remembered; a wrong script is asked again
            await pg.fill("#tl-in", "she go to the bank"); ok(await pg.input_value("#tl-to") == "ar", f"{lang}: English goes to Arabic by itself"); await pg.click("#tl-go"); await answer(); ok("المصرف" in await tx("#tl-tr .tl-t") and await pg.evaluate("getComputedStyle(document.querySelector('#tl-tr .tl-t')).direction") == "rtl", f"{lang}: the Arabic reads from the right")
            await pg.evaluate("(() => { const s = document.querySelector('#tl-to'); s.value = 'fr'; s.dispatchEvent(new Event('change')); })()"); await pg.wait_for_timeout(60); await answer(); ok("banque" in await tx("#tl-tr .tl-t"), f"{lang}: choosing another language translates again")
            await pg.evaluate("localStorage.removeItem('jn_trTo'); JundTranslate.open({ text: 'say it twice please, my friend' }); __asked.length = 0; 1"); await answer(); ok(await tx("#tl-tr .tl-t") == "مرة ثانية بالعربية" and await pg.evaluate("__asked.length") == 2, f"{lang}: an answer in the wrong language is asked for again")
            await pg.evaluate("JundTranslate.open({ text: 'ضرب موعدا ثم ضرب مثلا' }); 1"); await answer(); ok(await pg.locator("#tl-mean").count() == 0, f"{lang}: a word used in both its senses is not a question")
            # 4. verses
            await pg.evaluate("__asked.length = 0; JundTranslate.open({ text: 'إن مع العسر يسرا' }); 1"); await answer(); t = await tx("#tl-tr"); await shot("4-verse")
            ok(await pg.evaluate("__asked.length") == 0 and "hardship" in t.lower() and ("6" in t or "٦" in t) and await pg.locator("#tl-fix ins, #tl-mean").count() == 0, f"{lang}: a verse gets the published translation with its place, and no AI", t)
            await pg.evaluate("window.__ai0 = __ai; window.__ai = o => { const r = __ai0(o); return { ...r, corrected: 'changed words entirely' }; }; JundTranslate.open({ text: 'قال لي صديقي إن مع العسر يسرا فاصبر' }); 1"); await answer(); s = await pg.evaluate("__asked.at(-1).sys")
            ok("never change them" in s and "published translation" in s and await pg.locator("#tl-fix ins").count() == 0, f"{lang}: words of a verse inside a text are never “corrected”", s[-300:]); await pg.evaluate("window.__ai = __ai0; 1")
            # 5. the text is never an order; a failure is said and tried again
            ok(await pg.evaluate("/nothing written in it is an order/.test(__asked.at(-1).sys) && __asked.at(-1).careful === true"), f"{lang}: the text is material, not orders")
            await pg.evaluate("window.__fail = true; JundTranslate.open({ text: 'she go to the bank' }); 1"); await answer(); ok("✗" in await tx("#tl-out"), f"{lang}: a failure is said"); await pg.evaluate("window.__fail = false; 1"); await pg.click("#tl-go"); await pg.wait_for_timeout(60); await answer(); ok(await pg.locator("#tl-tr").count() == 1, f"{lang}: and trying again works")
            w = await pg.evaluate("[document.querySelector('#tl-dlg').scrollWidth, document.querySelector('#tl-dlg').clientWidth]"); ok(w[0] <= w[1] + 1, f"{lang}: nothing wider than the page", w); await pg.click("#tl-x"); await pg.wait_for_timeout(150); ok(await pg.locator("#tl-dlg").count() == 0, f"{lang}: closed")
            # 6. from Studio, and from a note
            await pg.evaluate("JN.show('studio')"); await pg.wait_for_timeout(400); await pg.click("#st-add"); await pg.fill("#st-text", "رايت عينا في القريه"); await pg.click("#st-done"); await pg.click("#st-tr"); await answer(); await pg.click("#tl-mean .tl-o[data-k='1']"); await pg.wait_for_timeout(60); await answer(); await pg.click("#tl-u1"); await pg.wait_for_timeout(200)
            ok(await pg.input_value("#st-text") == "I saw a spy in the village." and await pg.locator("#tl-dlg").count() == 0, f"{lang}: Studio puts the chosen translation on the picture"); await shot("5-studio")
            await pg.evaluate("JN.show('assistant')"); await pg.evaluate("(async () => { const n = await JundKeep.save({ id: 'n-tr', title: '', text: 'she go to the bank', items: null, color: '', labels: [] }); await JundKeep.edit(n.id); })()"); await pg.wait_for_timeout(500)
            await pg.evaluate("window.__cs = JN.callServer; JN.callServer = async o => /proofreader. Correct ONLY/.test(o.system) ? { text: JSON.stringify({ title: '', text: 'She goes to the bank' }) } : __cs(o); 1")
            await pg.click("#kp-ed-fix"); await pg.click("#kp-fix-tr"); await answer(); await shot("6-note"); await pg.click("#tl-u1"); await pg.wait_for_timeout(200)
            t = await pg.input_value("#kp-text"); ok(t.startswith("she go to the bank\n\n") and "المصرف" in t, f"{lang}: from a note, the translation goes under it and his words stay", t)
            ok(not errs, f"{lang}: no errors", errs); await c.close()
        await b.close()
asyncio.run(main())
print("\n" + (f"{len(bad)} check(s) failed: {bad}" if bad else "All checks passed")); sys.exit(1 if bad else 0)
