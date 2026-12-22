# The word of the day: once a day when the app opens, in the reader's language (English by default; Arabic only gets
# al-Muyassar under verses; Urdu, Roman Urdu and Hindi for the sayings too); the welcome asks for that language and interests.
import asyncio, sys
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/'
fails = []
def check(ok, w): print(("PASS " if ok else "FAIL ") + w); (None if ok else fails.append(w))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        c = await b.new_context(service_workers="block", viewport={"width": 390, "height": 844})
        await c.add_init_script("if (!sessionStorage.x) { sessionStorage.x = 1; localStorage.clear(); localStorage.setItem('jn_uiLang', JSON.stringify('ar')); localStorage.setItem('jn_welcomed','true'); localStorage.setItem('jn_opened','true'); localStorage.setItem('jn_dailyForce','true'); }")
        pg = await c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(BASE); await pg.wait_for_timeout(3500)
        check(await pg.locator('dialog.dw[open]').count() == 1, "the word of the day shows when the app opens")
        mean = await pg.evaluate("document.querySelector('dialog.dw .dw-mean')?.innerText || ''")
        check(len(mean) > 20 and not any('؀' <= ch <= 'ۿ' for ch in mean), f"…with its meaning in English by default ({mean[:50]})")
        await pg.click('dialog.dw .dw-x'); await pg.reload(); await pg.wait_for_timeout(3500)
        check(await pg.locator('dialog.dw[open]').count() == 0, "only once a day")
        # every saying has Arabic, its book and page, and its meaning in English, Urdu, Roman Urdu and Hindi
        bad = await pg.evaluate("JundDaily.SAYINGS.filter(x => !(x.ar && x.src && x.by && x.en && x.ur && x.ul && x.hi)).length")
        check(bad == 0, f"every saying has its source and its meaning in four languages ({bad} missing)")
        vi = await pg.evaluate("JundDaily.ALL.findIndex(x => x.v)"); si = await pg.evaluate("JundDaily.ALL.findIndex(x => x.s)")
        d0 = await pg.evaluate("Math.floor(Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()) / 864e5)")
        for code, want in [('ur-la', 'latin'), ('ur', 'arabic'), ('hi', 'devanagari')]:
            await pg.evaluate("c => JundDaily.setLang(c)", code)
            v = await pg.evaluate("k => JundDaily.item(k)", vi); s = await pg.evaluate("k => JundDaily.item(k)", si)
            ok = lambda t: bool(t) and (any('a' <= ch.lower() <= 'z' for ch in t) if want == 'latin' else any('؀' <= ch <= 'ۿ' for ch in t) if want == 'arabic' else any('ऀ' <= ch <= 'ॿ' for ch in t))
            check(ok(v.get('mean')) and ok(s.get('mean')), f"{code}: the verse and the saying are both in that language")
        check(await pg.evaluate("JSON.parse(localStorage.getItem('jn_quranSet')).tr") == 'hi', "the same language is used for the Quran's meaning")
        # the other 17 languages: every saying has its meaning there too (not English)
        miss = await pg.evaluate("fetch('data/sayings-tr.json').then(r => r.json()).then(t => ['ml','ta','bn','id','ms','tr','fa','fr','es','pt','de','ru','zh','sw','ha','bs','sv'].filter(c => !t[c] || t[c].length !== JundDaily.SAYINGS.length || t[c].some(x => !x)))")
        check(miss == [], f"every saying has its meaning in the other 17 languages ({miss})")
        for code, probe in [('fr', 'Allah'), ('zh', '真主'), ('fa', 'خدا')]:
            await pg.evaluate("c => JundDaily.setLang(c)", code)
            sx = await pg.evaluate("k => JundDaily.item(k)", si)
            en = await pg.evaluate("k => JundDaily.ALL[k].s.en", si)
            check(sx.get('mean') and sx.get('mean') != en and not sx.get('fallback'), f"{code}: the saying shows in that language, not English")
        await pg.evaluate("JundDaily.setLang('ar')")
        v = await pg.evaluate("k => JundDaily.item(k)", vi)
        check(bool(v.get('tafsir')) and not v.get('mean'), "Arabic only: al-Muyassar under the verse")
        await pg.evaluate("JundDaily.setLang('en'); JundDaily.open()"); await pg.wait_for_timeout(1500)
        await pg.click('#dw-lang'); await pg.wait_for_timeout(300)
        await pg.click('dialog.q-sheet [data-c="ur-la"]'); await pg.wait_for_timeout(1500)
        check((await pg.evaluate("document.querySelector('#dw-lang').innerText")).startswith('Roman Urdu'), "the language is changed from the card itself")
        # To Studio: the word opens in Studio as a picture, with its meaning and its source
        await pg.click('#dw-studio'); await pg.wait_for_timeout(1500)
        lay = await pg.evaluate("[...document.querySelectorAll('#screen-studio')].length && !document.querySelector('#screen-studio').hidden")
        check(bool(lay), "To Studio opens Studio with the word")
        await pg.evaluate("document.querySelector('dialog.dw')?.close()")
        # My worship has it, and the welcome asks for the language and interests
        await pg.evaluate("JundHub.open('worship')"); await pg.wait_for_timeout(300)
        check('كلمة اليوم' in await pg.inner_text('#screen-hub'), "My worship holds the word of the day")
        await b.close()
        # something is open, or he is writing, when the app starts: the word waits its turn and then comes by itself
        b = await p.chromium.launch(); c = await b.new_context(service_workers="block", viewport={"width": 390, "height": 844})
        await c.add_init_script("localStorage.setItem('jn_welcomed','true'); localStorage.setItem('jn_opened','true'); localStorage.setItem('jn_dailyForce','true'); localStorage.setItem('jn_uiLang', '\"en\"')")
        pg = await c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(BASE); await pg.evaluate("(() => { const d = document.createElement('dialog'); d.id = 'other'; d.textContent = 'Another window'; document.body.append(d); d.showModal(); })()")
        await pg.wait_for_timeout(3000)
        a = await pg.locator('dialog.dw').count()
        await pg.evaluate("document.querySelector('#other').remove(); document.querySelector('#as-text').focus()"); await pg.wait_for_timeout(3500)
        a2 = await pg.locator('dialog.dw').count()
        await pg.evaluate("document.activeElement.blur()"); await pg.wait_for_timeout(4500)
        check([a, a2, await pg.locator('dialog.dw[open]').count()] == [0, 0, 1], "the word never lands on top of something or on his writing, and comes by itself after")
        await b.close()
        # on a small phone the buttons and the close mark are always in sight; only the words roll
        b = await p.chromium.launch(); c = await b.new_context(service_workers="block", viewport={"width": 320, "height": 560})
        await c.add_init_script("localStorage.setItem('jn_welcomed','true'); localStorage.setItem('jn_opened','true'); localStorage.setItem('jn_uiLang', '\"en\"')")
        pg = await c.new_page(); await pg.goto(BASE); await pg.wait_for_timeout(1500)
        out = []
        for i in range(12):
            await pg.evaluate("i => { if (i) document.querySelector('#dw-next').click(); else JundDaily.open(); }", i); await pg.wait_for_timeout(500)
            r = await pg.evaluate('''(() => { const d = document.querySelector('dialog.dw').getBoundingClientRect();
              return [...document.querySelectorAll('.dw-x, .dw-foot button')].filter(e => { const r = e.getBoundingClientRect(); return r.bottom > d.bottom - 4 || r.top < d.top || r.right > d.right || r.left < d.left || e.scrollWidth > e.clientWidth + 1 || r.height > 60; }).map(e => e.id || e.className); })()''')
            if r: out.append((i, r))
        check(not out, f"on a small phone every button of the word of the day is whole and in sight ({out[:3]})")
        await b.close()
        # a fresh install goes through the welcome
        b = await p.chromium.launch(); c = await b.new_context(service_workers="block", viewport={"width": 390, "height": 844})
        await c.add_init_script("if (!sessionStorage.x) { sessionStorage.x = 1; localStorage.clear(); localStorage.setItem('jn_uiLang', JSON.stringify('ar')); localStorage.setItem('jn_opened','true'); localStorage.setItem('jn_welcomeStep','3'); }")
        pg = await c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(BASE); await pg.wait_for_timeout(2000)
        check(await pg.locator('.wl [data-rl]').count() == 5 and await pg.locator('.wl [data-int]').count() == 5, "the welcome asks for interests and the reading language")
        check(await pg.evaluate("document.querySelector('.wl [data-rl].on')?.dataset.rl") == 'en', "…English is chosen by default")
        await pg.click('.wl [data-rl="ur"]'); await pg.click('.wl [data-int="quran"]'); await pg.click('.wl .wl-next'); await pg.wait_for_timeout(500)
        r = await pg.evaluate("[localStorage.getItem('jn_readLang'), JSON.parse(localStorage.getItem('jn_me')).interests]")
        check(r[0] == '"ur"' and r[1] == ['quran'], f"…and keeps the choice ({r})")
        check(not errs, f"no page errors {errs[:2]}")
        await b.close()
asyncio.run(main())
raise SystemExit(1 if fails else 0)
