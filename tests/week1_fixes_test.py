"""Fixes for problems users reported on 22 December 2026 (each was found in the code first):
- leaving the Mushaf pages by a tab or another screen no longer freezes the whole app (the page lock is lifted);
- without internet the Mushaf pages fall back to the text for this visit only, not for good;
- a note's colour shows in every colour theme;
- the Hijri date on Today comes from the safe helper (no "1448 BC"), in Arabic and English;
- the countdown is called "Start of the Hijri year" / «بداية السنة الهجرية»;
- back from a Discover Islam topic or an adhkar set goes to their list first; a failing layer never breaks back;
- each adhkar reminder opens its own set (morning, evening, sleep).
Run: python3 tests/week1_fixes_test.py [http://localhost:8765/]"""
import asyncio, json, sys
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/"
fails = []
def check(ok, msg):
    print(("PASS " if ok else "FAIL ") + msg, flush=True)
    if not ok: fails.append(msg)

INIT = "if (!sessionStorage.x) { sessionStorage.x = 1; localStorage.clear(); localStorage.setItem('jn_uiLang', JSON.stringify('%s')); localStorage.setItem('jn_welcomed','true'); localStorage.setItem('jn_opened','true'); localStorage.setItem('jn_quranSet', JSON.stringify({ mode: 'mushaf' })); }"

async def page(b, lang="en", offline_pages=False):
    c = await b.new_context(viewport={"width": 390, "height": 844}, service_workers="block", has_touch=True, is_mobile=True)
    await c.add_init_script(INIT % lang)
    await c.route("**/api.aladhan.com/**", lambda r: r.abort())
    await c.route("**/*.workers.dev/**", lambda r: r.abort())
    if offline_pages: await c.route("**/data/mushaf.json", lambda r: r.abort())
    pg = await c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    await pg.goto(BASE); await pg.wait_for_timeout(1500)
    return c, pg, errs

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        c, pg, errs = await page(b)
        # 1. the Mushaf pages, then another screen by a tab: the app still scrolls
        await pg.evaluate("JundQuran.open(2, 255)"); await pg.wait_for_timeout(2000)
        locked = await pg.evaluate("document.body.classList.contains('q-pages')")
        await pg.evaluate("JN.show('library')"); await pg.wait_for_timeout(500)
        st = await pg.evaluate("[document.body.classList.contains('q-pages'), getComputedStyle(document.body).overflow]")
        check(locked and not st[0] and st[1] != 'hidden', f"leaving the Mushaf pages by a tab unlocks the app ({locked}, {st})")
        # 3. a coloured note in a colour theme
        await pg.evaluate("JundKeep.addMany([{ id: 'n-col', title: 'Colour test', text: 'x', created: Date.now() }])")
        await pg.evaluate("document.documentElement.dataset.ink = 'paper'; JN.show('library')"); await pg.wait_for_timeout(600)
        plain = await pg.evaluate("getComputedStyle(document.querySelector('.kp-card[data-id=\"n-col\"]')).backgroundColor")
        await pg.evaluate("(() => { const c = document.querySelector('.kp-card[data-id=\"n-col\"]'); c.dataset.c = 'mint'; })()")
        mint = await pg.evaluate("getComputedStyle(document.querySelector('.kp-card[data-id=\"n-col\"]')).backgroundColor")
        check(plain != mint, f"a note's colour shows in a colour theme ({plain} → {mint})")
        # 4. the Hijri date on Today: the safe helper's numbers, no "BC"
        await pg.evaluate("JN.show('assistant')"); await pg.wait_for_timeout(600)
        safe = await pg.evaluate("JundFeatures.hijri(new Date())")
        today = await pg.evaluate("document.querySelector('#screen-assistant')?.innerText || ''")
        check(safe and safe in today and 'BC' not in today, f"the Hijri date on Today is the safe one ({safe})")
        # 5. the countdown name
        names = await pg.evaluate("JundCount.list ? (JundCount.list() || []).map(x => x.title).join(' | ') : ''")
        check('Start of the Hijri year' in names and 'Islamic New Year' not in names, "the countdown is 'Start of the Hijri year'")
        # 6. back from inner pages
        await pg.evaluate("JundIslam.open(JundIslam.TOPICS[0].id)"); await pg.wait_for_timeout(400)
        r = await pg.evaluate("JundHardBack()")
        on = await pg.evaluate("[!document.querySelector('#screen-islam').hidden, !!document.querySelector('#is-back')]")
        check(r == 'done' and on[0] and not on[1], f"back from a Discover Islam topic goes to its topics ({r}, {on})")
        await pg.evaluate("JundAdhkar.open('morning')"); await pg.wait_for_timeout(400)
        r = await pg.evaluate("JundHardBack()")
        still = await pg.evaluate("!document.querySelector('#screen-adhkar').hidden")
        check(r == 'done' and still, f"back from an adhkar set goes to the adhkar list ({r})")
        r = await pg.evaluate("(() => { const k = JundKeep.back; JundKeep.back = () => { throw new Error('boom'); }; const v = JundHardBack(); JundKeep.back = k; return v; })()")
        check(r == 'done', f"a layer that fails never breaks back or closes the app ({r})")
        # 7. each adhkar reminder opens its own set
        await pg.evaluate("""(() => { localStorage.setItem('jn_adhkarRemind', JSON.stringify({ morning: 20, evening: 15, sleep: '22:30' }));
            JundFeatures.timesFor = () => ({ Fajr: '05:32', Sunrise: '06:54', Dhuhr: '12:21', Asr: '15:31', Maghrib: '17:48', Isha: '19:18' }); })()""")
        views = await pg.evaluate("[...new Set(JundAdhkar.alarms().map(x => x.view))].sort()")
        check(views == ['eveningadhkar', 'morningadhkar', 'sleepadhkar'] and all(len(v) <= 20 and v.isalpha() for v in views),
              f"adhkar reminders name their set, in a form the Android app passes on ({views})")
        check(not errs, f"no page errors {errs[:2]}")
        await c.close()
        # the reminder's address opens the morning set
        c = await b.new_context(viewport={"width": 390, "height": 844}, service_workers="block")
        await c.add_init_script(INIT % 'en'); await c.route("**/api.aladhan.com/**", lambda r: r.abort())
        pg = await c.new_page(); await pg.goto(BASE + "?view=morningadhkar"); await pg.wait_for_timeout(1800)
        txt = await pg.evaluate("document.querySelector('#screen-adhkar:not([hidden])')?.innerText || ''")
        check('Morning' in txt or 'الصباح' in txt, "opening the morning reminder shows the morning adhkar")
        await c.close()
        # 2. no internet for the pages: text now, pages again next time
        c, pg, errs = await page(b, offline_pages=True)
        await pg.evaluate("JundQuran.open(2, 255)"); await pg.wait_for_timeout(2000)
        res = await pg.evaluate("[!!document.querySelector('#mp'), document.querySelectorAll('#q-body [data-a]').length, JSON.parse(localStorage.getItem('jn_quranSet')).pages]")
        check(not res[0] and res[1] > 0 and res[2] is not False, f"offline: the text for now, the pages are not switched off for good ({res})")
        await c.close()
        # weak internet: a server that never answers is given up on (30 s, tried twice), it does not hang for ever
        c = await b.new_context(service_workers="block"); await c.add_init_script(INIT % "en"); await c.route("**/api.aladhan.com/**", lambda r: r.abort())
        held = []
        await c.route("**/*.workers.dev/**", lambda r: held.append(r))   # taken, and never answered
        pg = await c.new_page(); await pg.clock.install(); await pg.goto(BASE); await pg.wait_for_timeout(800)
        await pg.evaluate("window.__r = 'waiting'; JN.serverFetch('/ical', { method: 'POST', body: '{}' }).then(() => window.__r = 'ok', e => window.__r = e.code); 1")
        await pg.wait_for_timeout(300); first = await pg.evaluate("window.__r")
        for _ in range(3): await pg.clock.fast_forward(31_000); await pg.wait_for_timeout(300)
        check(first == 'waiting' and await pg.evaluate("window.__r") == 'ai_timeout', f"a server that never answers is given up on ({await pg.evaluate('window.__r')})")
        for r in held:
            try: await r.abort()
            except Exception: pass
        await c.close()
        # Arabic: the Hijri date in Arabic month names and digits
        c, pg, errs = await page(b, lang="ar")
        today = await pg.evaluate("document.querySelector('#screen-assistant')?.innerText || ''")
        check('هـ' in today and 'BC' not in today and 'ق.م' not in today, "Arabic Today shows the Hijri date with هـ and no 'BC'")
        await c.close()
        await b.close()
    print(f"\n{'ALL PASSED' if not fails else str(len(fails)) + ' FAILED'}")
    sys.exit(1 if fails else 0)
asyncio.run(main())
