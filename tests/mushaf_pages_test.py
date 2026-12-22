"""The Mushaf as printed pages (King Fahd Complex script, Madinah Mushaf 1441H), turned right to left:
- a verse opens on its own page (2:255 on page 42), with 15 lines, the surah and juz on top and the page number below;
- turning the page (right to left) shows the next page and keeps where he reached;
- tapping a word opens that verse's sheet (bookmark here, to my notes…); a coloured verse shows its colour on the page;
- pages 1 and 2 are centred like the print; the settings switch goes back to the scrolling text.
Run: python3 tests/mushaf_pages_test.py [http://localhost:8765/]"""
import asyncio, json, sys
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/"
fails = []
def check(ok, msg):
    print(("PASS " if ok else "FAIL ") + msg, flush=True)
    if not ok: fails.append(msg)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        c = await b.new_context(viewport={"width": 390, "height": 844}, service_workers="block", has_touch=True, is_mobile=True)
        await c.add_init_script("if (!sessionStorage.x) { sessionStorage.x = 1; localStorage.clear(); localStorage.setItem('jn_uiLang', JSON.stringify('ar')); localStorage.setItem('jn_welcomed','true'); localStorage.setItem('jn_opened','true'); localStorage.setItem('jn_quranSet', JSON.stringify({ mode: 'mushaf' })); }")
        await c.route("**/api.aladhan.com/**", lambda r: r.abort())
        pg = await c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(BASE); await pg.wait_for_timeout(1200)
        await pg.evaluate("JundQuran.open(2, 255)"); await pg.wait_for_selector("#mp-view:not(.bars)", timeout=12000); await pg.wait_for_timeout(500)   # the tools have gone by themselves
        info = await pg.evaluate("""(() => { const s = [...document.querySelectorAll('#mp .mp-pg.full')].find(x => Math.abs(x.getBoundingClientRect().left) < 5);
            return { page: s && +s.dataset.p, lines: s ? s.querySelectorAll('.mp-ln').length : 0, top: s?.querySelector('.mp-top')?.textContent, foot: s?.querySelector('.mp-foot')?.textContent,
                     v255: s ? s.querySelectorAll('[data-v="2:255"]').length : 0, font: s ? getComputedStyle(s.querySelector('.mp-ln:not(.mp-h)')).fontFamily : '' }; })()""")
        print(info)
        check(info["page"] == 42 and info["lines"] == 15, f"2:255 opens on its own printed page, 42, with 15 lines ({info['page']}, {info['lines']})")
        check("البقرة" in (info["top"] or "") and "٣" in (info["top"] or "") and info["foot"] == "٤٢", "the surah and juz on top, the page number below")
        check(info["v255"] > 10 and "QCF4" in info["font"], "the verses are written in the King Fahd Complex page font")
        loaded = await pg.evaluate("document.fonts.check('20px QCF4_Hafs_03')")
        check(loaded, "the page's font is loaded")
        # every justified line fills the width (as printed), nothing spills over
        fit = await pg.evaluate("""(() => { const s = document.querySelector('#mp .mp-pg[data-p="42"] .mp-lines'); const W = s.clientWidth;
            return [...s.querySelectorAll('.mp-ln')].map(l => Math.round([...l.children].reduce((w, c) => w + c.getBoundingClientRect().width, 0) / W * 100)); })()""")
        check(max(fit) <= 100 and min(fit) >= 80, f"each line fits the page width ({min(fit)}–{max(fit)}%)")
        # turn the page right to left: page 43, and the place is kept
        await pg.evaluate("document.querySelector('#mp').scrollBy({ left: -innerWidth, behavior: 'instant' })"); await pg.wait_for_timeout(2600)
        w = await pg.text_content("#q-where")
        check("٤٣" in w, f"turning the page shows page 43 ({w})")
        await pg.wait_for_timeout(1500)
        l = await pg.evaluate("JSON.parse(localStorage.getItem('jn_quranLast'))")
        check(l and l["s"] == 2 and l["a"] == 257, f"…and keeps where he reached: the first verse of that page, 2:257 ({l})")
        # one tap shows the tools; then a tap on a word opens that verse's sheet (more in fullpage_quran_test)
        await pg.evaluate("document.querySelector('#mp .mp-pg[data-p=\"43\"] [data-v=\"2:258\"]').click()"); await pg.wait_for_timeout(600)
        check(await pg.evaluate("!document.querySelector('dialog.q-sheet[open]') && !!document.querySelector('#mp-view.bars')"), "the first tap only shows the tools")
        await pg.evaluate("document.querySelector('#mp .mp-pg[data-p=\"43\"] [data-v=\"2:258\"]').click()"); await pg.wait_for_timeout(700)
        sheet = await pg.evaluate("document.querySelector('dialog.q-sheet[open]')?.innerText || ''")
        check("٢٥٨" in sheet or "258" in sheet, "tapping a word opens that verse's sheet")
        has = await pg.evaluate("!!document.querySelector('dialog.q-sheet[open] [data-do=\"rib\"]') && !!document.querySelector('dialog.q-sheet[open] [data-do=\"notes\"]')")
        check(has, "…with Bookmark here and To my notes")
        await pg.evaluate("document.querySelector('dialog.q-sheet[open]')?.close()"); await pg.wait_for_timeout(300)
        # a coloured verse shows its colour on the page
        await pg.evaluate("localStorage.setItem('jn_quranMarks', JSON.stringify({ '2:258': { h: 'gold' } })); JundQuran.open(2, 258)"); await pg.wait_for_timeout(2200)
        col = await pg.evaluate("document.querySelectorAll('#mp .mp-pg[data-p=\"43\"] .h-gold[data-v=\"2:258\"]').length")
        check(col > 5, f"a coloured verse shows its colour on the page ({col})")
        # pages 1 and 2: centred lines, like the print
        await pg.evaluate("JundQuran.open(1, 1)"); await pg.wait_for_timeout(2200)
        p1 = await pg.evaluate("document.querySelector('#mp .mp-pg[data-p=\"1\"] .mp-lines')?.className || ''")
        check("mp-open" in p1, "page 1 is set open and centred, like the print")
        # the switch back to the scrolling text
        await pg.evaluate("localStorage.setItem('jn_quranSet', JSON.stringify({ mode: 'mushaf', pages: false })); JundQuran.open(2, 255)"); await pg.wait_for_timeout(1500)
        back = await pg.evaluate("[!!document.querySelector('#mp'), document.querySelectorAll('#q-body [data-a]').length]")
        check(not back[0] and back[1] == 286, f"with pages off, the scrolling text is back ({back})")
        check(not errs, f"no page errors {errs[:2]}")
        await b.close()
    print(f"\n{'ALL PASSED' if not fails else str(len(fails)) + ' FAILED'}")
    print("\n--- the full page ---")
    import fullpage_quran_test
    more = await fullpage_quran_test.main()
    sys.exit(1 if fails or more else 0)
asyncio.run(main())
