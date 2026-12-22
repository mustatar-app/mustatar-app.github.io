# Three places instead of many (My plan, My worship, My tools), a strip to move between the parts of a place,
# a calmer side menu; adhkar one at a time (tap anywhere, moves on by itself), favourites, text size, tasbeeh, Qibla.
import asyncio, sys
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/'
fails = []
def check(ok, w): print(("PASS " if ok else "FAIL ") + w); (None if ok else fails.append(w))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        c = await b.new_context(service_workers="block", viewport={"width": 390, "height": 844})
        await c.add_init_script("if (!sessionStorage.x) { sessionStorage.x = 1; localStorage.clear(); localStorage.setItem('jn_uiLang', JSON.stringify('ar')); localStorage.setItem('jn_welcomed','true'); localStorage.setItem('jn_opened','true'); }")
        pg = await c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(BASE); await pg.wait_for_timeout(1500)
        await pg.evaluate("JN.show('me')"); await pg.wait_for_timeout(300)
        hubs = await pg.evaluate("[...document.querySelectorAll('#screen-me .me-hub[data-hub] b')].map(b => b.innerText)")
        check(hubs == ['أدواتي'], f"Me holds My tools (Plan and Worship are tabs) ({hubs})")
        check(await pg.evaluate("!document.querySelector('#screen-me [data-k=goal]') && !document.querySelector('#screen-me [data-k=habit]')"), "the long lists are gone from Me")
        await pg.click('.tabbar [data-nav=calendar]'); await pg.wait_for_timeout(400)
        check(await pg.locator('#screen-calendar #plan-line').count() == 1, "the Plan tab is the calendar, with one line to My plan on top")
        await pg.click('#plan-line'); await pg.wait_for_timeout(300)
        rows = await pg.evaluate("[...document.querySelectorAll('#screen-hub .hub-row b')].map(b => b.innerText)")
        check(rows[:4] == ['الأهداف والأولويات', 'العادات والمدرّب', 'محاسبة النفس', 'التذكيرات'] and len(rows) == 8, f"My plan holds goals, habits, self-review, reminders and the rest ({rows})")
        await pg.click('#screen-hub .hub-row[data-k=habits]'); await pg.wait_for_timeout(400)
        check(await pg.locator('.hub-strip').count() == 0 and not await pg.evaluate("document.querySelector('#screen-habits').hidden"), "a part opens on its own page, with no strip on top")
        check(await pg.evaluate("document.querySelector('.tabbar .on').dataset.nav") == 'calendar', "the Plan tab stays lit inside My plan")
        await pg.evaluate("history.back()"); await pg.wait_for_timeout(500)
        check(not await pg.evaluate("document.querySelector('#screen-hub').hidden"), "back returns to the place")
        # side menu
        await pg.evaluate("JundDrawer.open()"); await pg.wait_for_timeout(400)
        check(await pg.locator('.dr-main').count() == 0 and await pg.locator('#dr-chats').count() == 1, "the side menu is for chats (the places are the bottom tabs)")
        sq = await pg.evaluate("(() => { const i = document.querySelector('#dr-q'), s = getComputedStyle(i); return [s.borderTopWidth, s.backgroundColor]; })()")
        check(sq[0] == '0px' and sq[1] in ('rgba(0, 0, 0, 0)', 'transparent'), f"the chat search is one clean box ({sq})")
        check(await pg.evaluate("getComputedStyle(document.querySelector('.tabbar')).visibility") == 'hidden', "the bottom bar steps aside while the menu is open")
        await pg.evaluate("document.querySelector('.dr-x').click()"); await pg.wait_for_timeout(300)
        # adhkar, one at a time
        await pg.evaluate("JundAdhkar.open('morning')"); await pg.wait_for_timeout(700)
        pos = await pg.inner_text('.azf-pos')
        check('١ من ٣٣' in pos, f"one dhikr at a time, with where you are ({pos})")
        await pg.click('#azf'); await pg.wait_for_timeout(700)
        check('٢ من ٣٣' in await pg.inner_text('.azf-pos'), "tapping anywhere on Ayat al-Kursi (once) counts it and moves on by itself")
        for _ in range(2): await pg.click('#azf'); await pg.wait_for_timeout(120)
        check(await pg.evaluate("document.querySelector('#az-count b').innerText") == '١' and '٢ من ٣٣' in await pg.inner_text('.azf-pos'), "a dhikr said three times counts down 3 → 1")
        await pg.click('#azf'); await pg.wait_for_timeout(700)
        check('٣ من ٣٣' in await pg.inner_text('.azf-pos'), "…and moves on when done")
        size0 = await pg.evaluate("getComputedStyle(document.querySelector('.azf .az-text')).fontSize"); await pg.click('#az-bigger'); await pg.wait_for_timeout(100)
        size1 = await pg.evaluate("getComputedStyle(document.querySelector('.azf .az-text')).fontSize")
        check(float(size1[:-2]) > float(size0[:-2]), f"A+ makes the text bigger ({size0} → {size1})")
        await pg.click('#az-fav'); await pg.wait_for_timeout(200)
        await pg.evaluate("JundAdhkar.open('fav')"); await pg.wait_for_timeout(500)
        check('١ من ١' in await pg.inner_text('.azf-pos'), "a starred dhikr is kept in My adhkar")
        await pg.click('#az-view'); await pg.wait_for_timeout(300)
        check(await pg.locator('.az-list .az-card').count() == 1, "the same adhkar can be read as a list")
        await pg.evaluate("localStorage.setItem('jn_adhkarView', JSON.stringify('one'))")
        # the page follows the app's language; the dhikr itself is always right to left; the arrows point the way they go
        for l in ('en', 'ar'):
            c2 = await b.new_context(service_workers="block", viewport={"width": 390, "height": 844})
            await c2.add_init_script("localStorage.setItem('jn_uiLang', JSON.stringify('%s')); localStorage.setItem('jn_welcomed','true'); localStorage.setItem('jn_opened','true'); localStorage.setItem('jn_dailyWord','false')" % l)
            p2 = await c2.new_page(); await p2.goto(BASE); await p2.wait_for_timeout(1500)
            await p2.evaluate("JundHub.open('worship')"); await p2.wait_for_timeout(300)
            await p2.evaluate("JundAdhkar.open('morning')"); await p2.wait_for_timeout(700)
            r = await p2.evaluate('''(() => { const x = q => { const r = document.querySelector('#screen-adhkar ' + q).getBoundingClientRect(); return r.left + r.width / 2; };
              const s = getComputedStyle(document.querySelector('.azf-bar')).backgroundColor;
              return { backLeft: x('#az-back') < 195, prevLeft: x('#az-prev') < x('#az-next'), prev: document.querySelector('#az-prev').textContent, dhikr: getComputedStyle(document.querySelector('.az-text')).direction, solid: !/rgba|\\//.test(s) }; })()''')
            en = l == 'en'
            check(r == {'backLeft': en, 'prevLeft': en, 'prev': '‹', 'dhikr': 'rtl', 'solid': True}, f"{l}: Back and the arrows stand on the side of the language, the dhikr is right to left, nothing shows through the bar ({r})")
            await c2.close()
        # tasbeeh and Qibla
        await pg.evaluate("JundAdhkar.tasbeeh()"); await pg.wait_for_timeout(300)
        for _ in range(4): await pg.click('#tsb-tap'); await pg.wait_for_timeout(60)
        check(await pg.inner_text('.tsb-n') == '٤' and '٤' in await pg.inner_text('.tsb-day'), "the tasbeeh counts anywhere you tap, and keeps today's total")
        await pg.evaluate("document.querySelector('dialog.tsb').close(); localStorage.setItem('jn_prayerPlace', JSON.stringify({ key: 'x', name: 'London', lat: 51.5074, lon: -0.1278 })); JundQibla.open()"); await pg.wait_for_timeout(300)
        big = await pg.inner_text('.qb-big')
        check(big.strip() == '١١٩°', f"the Qibla from London is 119° from north ({big})")
        check(not errs, f"no page errors {errs[:2]}")
        await b.close()
asyncio.run(main())
raise SystemExit(1 if fails else 0)
