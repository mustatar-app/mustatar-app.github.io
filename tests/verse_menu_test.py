"""The menu of a verse and the colours on the printed page (his message of 30 December): a bookmark colours its whole verse on the
page at once, also when it arrives from another phone; one touch places it, takes it off, and Undo puts it back; the verse stays
in sight above its menu; the menu wears the colours of the page; the icons are one family.
python3 -m http.server 8765 in the repo, then: python3 tests/verse_menu_test.py http://localhost:8765/"""
import asyncio, sys
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/"
fails = []
def check(ok, msg):
    print(("PASS " if ok else "FAIL ") + msg, flush=True)
    if not ok: fails.append(msg)
INIT = "if (!sessionStorage.x) { sessionStorage.x = 1; for (const [k, v] of Object.entries({ welcomed: true, opened: true, designV: 2, mushafTips2: 1, uiLang: '%s', theme: '%s', quranSet: { mode: 'mushaf', paper: '%s' } })) localStorage.setItem('jn_' + k, JSON.stringify(v)); }"
PG = "#mp .mp-pg[data-p=\"42\"]"
BAND = """v => { const l = document.querySelector('#mp .mp-pg[data-p="42"] .mp-band[data-band="' + v + '"]'); if (!l) return null;
  const words = [...document.querySelectorAll('#mp .mp-pg[data-p="42"] span[data-v="' + v + '"]')].map(x => x.getBoundingClientRect()), b = [...l.children].map(x => x.getBoundingClientRect());
  const inside = words.every(w => b.some(r => w.left + w.width / 2 > r.left && w.left + w.width / 2 < r.right && w.top + w.height / 2 > r.top && w.top + w.height / 2 < r.bottom));
  const other = [...document.querySelectorAll('#mp .mp-pg[data-p="42"] span[data-v]')].filter(x => x.dataset.v !== v).map(x => x.getBoundingClientRect()).some(w => b.some(r => w.left + w.width / 2 > r.left && w.left + w.width / 2 < r.right && w.top + w.height / 2 > r.top && w.top + w.height / 2 < r.bottom));
  const s = b.sort((x, y) => x.top - y.top); return { n: b.length, inside, other, joined: s.every((r, i) => !i || r.top <= s[i - 1].bottom + .5), col: getComputedStyle(l.firstChild).backgroundColor }; }"""
async def tap(pg, v):
    r = await pg.evaluate("v => { const e = document.querySelector('#mp .mp-pg[data-p=\"42\"] [data-v=\"' + v + '\"]').getBoundingClientRect(); return [e.left + e.width / 2, e.top + e.height / 2]; }", v)
    await pg.touchscreen.tap(*r); await pg.wait_for_selector("dialog.q-vm[open]"); await pg.wait_for_timeout(600)
async def close(pg): await pg.evaluate("document.querySelector('dialog.q-sheet[open]')?.close()"); await pg.wait_for_timeout(400)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for lang, theme, paper in (("ar", "mustatar-day", "auto"), ("en", "mustatar-night", "cream")):
            c = await b.new_context(viewport={"width": 390, "height": 844}, service_workers="block", has_touch=True, is_mobile=True); await c.add_init_script(INIT % (lang, theme, paper))
            for u in ("**/api.aladhan.com/**", "**/*.workers.dev/**", "**/everyayah.com/**"): await c.route(u, lambda r: r.abort())
            pg = await c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
            await pg.goto(BASE); await pg.wait_for_timeout(900); await pg.evaluate("JundQuran.open(2, 255)"); await pg.wait_for_selector(PG + " .mp-ln", timeout=15000); await pg.wait_for_selector("#mp-view:not(.bars)", timeout=15000); await pg.wait_for_timeout(600)
            before = await pg.evaluate("document.querySelectorAll('.mp-band').length"); check(before == 0, f"{lang}: a page with no marks has no colour")
            # one touch opens the menu; the verse is coloured and seen above it
            await tap(pg, "2:255"); t = await pg.inner_text("dialog.q-vm")
            check(("255" if lang == "en" else "٢٥٥") in t and "ٱللَّهُ" not in t, f"{lang}: the menu names the verse and does not write it out again")
            x = await pg.evaluate("(() => { const d = document.querySelector('dialog.q-vm').getBoundingClientRect(), w = [...document.querySelectorAll('#mp .mp-pg[data-p=\"42\"] span[data-v=\"2:255\"]')].map(x => x.getBoundingClientRect()); return { top: d.top, h: d.height, first: Math.min(...w.map(r => r.top)), last: Math.max(...w.map(r => r.bottom)) }; })()")
            check(x["h"] <= 844 * .57 and x["first"] >= 0 and x["last"] <= x["top"], f"{lang}: the menu takes about half the screen and the whole verse is seen above it ({x})")
            check(bool(await pg.evaluate(BAND, "2:255")), f"{lang}: the touched verse is coloured while its menu is open")
            col = await pg.evaluate("[getComputedStyle(document.querySelector('dialog.q-vm .q-vg')).backgroundColor, getComputedStyle(document.querySelector('#mp-view')).backgroundColor]")
            check(col[0] == "rgb(255, 253, 245)" and col[0] == col[1], f"{lang}: the menu wears the colour of the page ({col})")
            rows = await pg.evaluate("[...document.querySelectorAll('.q-vm button.q-vr')].map(x => Math.round(x.getBoundingClientRect().height))"); check(min(rows) >= 48, f"{lang}: every line is easy to touch ({min(rows)}px)")
            check(await pg.evaluate("[...document.querySelectorAll('.q-vm .q-vr > svg')].every(x => x.querySelector('[fill-opacity]') && x.getBoundingClientRect().width === 25)"), f"{lang}: the icons are one family")
            # one touch: the bookmark is on the verse and seen at once
            await pg.click("dialog.q-vm [data-do=put]"); await pg.wait_for_timeout(500); m = await pg.evaluate(BAND, "2:255")
            check(m and m["inside"] and not m["other"] and m["joined"], f"{lang}: the bookmark colours every word of its verse, nothing else, with no gaps ({m})")
            check(await pg.locator(PG + " .mp-end .q-rib-on").count() == 1, f"{lang}: a ribbon sits on the number of the verse")
            check(not await pg.evaluate("!!document.querySelector('dialog.q-sheet[open]')"), f"{lang}: and the page is free again")
            # to another verse, and Undo
            await tap(pg, "2:253"); await pg.click("dialog.q-vm [data-do=put]"); await pg.wait_for_timeout(400)
            check(await pg.evaluate(BAND, "2:253") and not await pg.evaluate(BAND, "2:255"), f"{lang}: moving it moves the colour")
            await pg.get_by_role("button", name="Undo" if lang == "en" else "تراجع").first.click(); await pg.wait_for_timeout(500)
            check(await pg.evaluate(BAND, "2:255") and not await pg.evaluate(BAND, "2:253"), f"{lang}: Undo puts it back")
            await tap(pg, "2:255"); await pg.click("dialog.q-vm [data-do=off]"); await pg.wait_for_timeout(500)
            check(not await pg.evaluate(BAND, "2:255") and await pg.locator(".q-rib-on").count() == 0, f"{lang}: one touch takes it off")
            # from the list of bookmarks (the way that showed nothing before)
            await tap(pg, "2:254"); await pg.click("dialog.q-vm [data-do=rib]"); await pg.wait_for_timeout(300); await pg.click("dialog.q-sheet [data-r=green]"); await pg.wait_for_timeout(600)
            check((await pg.evaluate(BAND, "2:254") or {}).get("inside"), f"{lang}: a bookmark chosen from the list is seen at once too"); await close(pg)
            # his own colour
            await tap(pg, "2:256"); await pg.click("dialog.q-vm [data-h=blue]"); await pg.wait_for_timeout(400); await close(pg)
            check((await pg.evaluate(BAND, "2:256") or {}).get("col") == "rgb(91, 141, 239)", f"{lang}: a verse he colours is coloured the same calm way")
            # from another phone, while the page is open
            r = await pg.evaluate("(() => { const all = JSON.parse(localStorage.getItem('jn_quranRibbons')); return all.find(x => x.id === 'green') || all.find(x => x.s); })()")
            await pg.evaluate("r => JundQuran.fromCloud('qrib:' + r.id, { ...r, s: 2, a: 253, t: Date.now() + 5000 })", r); await pg.wait_for_timeout(500)
            check(await pg.evaluate(BAND, "2:253") and not await pg.evaluate(BAND, "2:254"), f"{lang}: moved on another phone, it moves here while the page is open")
            # the meaning opens inside the menu
            await tap(pg, "2:255"); await pg.click("dialog.q-vm [data-do=tr]"); await pg.wait_for_function("document.querySelector('#q-more')?.innerText.length > 80", timeout=15000)
            check(await pg.evaluate("document.querySelector('dialog.q-vm').scrollWidth <= 390"), f"{lang}: the meaning opens under its line"); await close(pg)
            check(await pg.evaluate("getComputedStyle(document.querySelector('#mp')).translate") in ("none", "0px"), f"{lang}: the page goes back to its place")
            # the other way of reading shows it as well
            await pg.evaluate("(() => { const s = JSON.parse(localStorage.getItem('jn_quranSet')); s.mode = 'tr'; localStorage.setItem('jn_quranSet', JSON.stringify(s)); JundQuran.open(2, 253); })()"); await pg.wait_for_selector('#q-body [data-a="253"].qa-rb', timeout=15000)
            check(True, f"{lang}: with the translation the verse is coloured too"); check(not errs, f"{lang}: no errors {errs[:2]}"); await c.close()
        await b.close()
    print("ALL PASSED" if not fails else f"{len(fails)} FAILED: {fails}"); sys.exit(bool(fails))
asyncio.run(main())
