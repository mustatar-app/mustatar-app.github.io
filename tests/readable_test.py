"""Junaid's pictures of 22 December: every note must be readable in every colour, picture and theme; ⋮ never stands on the
title; the prayer line shows now where it is; the menu has one straight edge; no instructions on the Quran page; the word
of the day comes with the phone's own day.
Run: python3 -m http.server 8765 in the repo, then: python3 tests/readable_test.py http://localhost:8765/"""
import asyncio, datetime, json, pathlib, re, sys
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/"
fails = []
def check(ok, msg):
    print(("PASS " if ok else "FAIL ") + msg)
    if not ok: fails.append(msg)
THEMES = ["mustatar-night", "mustatar-day", "navy", "light", "glass", "glass-light", "nature"]
# every picture a note may carry, with the ones that were taken out and may still be written on old notes
BGS = ["", "meadow", "rain", "forest", "river", "breeze", "morning", "leaves", "waves", "stars", "geo", "dots", "ruled", "dunes", "hills", "desert", "nightsky",
       "mosque", "lanterns", "eid", "books", "coffee", "travel", "garden", "sea", "palms", "tasks"]
COLORS = ["", "coral", "peach", "sand", "mint", "sage", "fog", "storm", "dusk", "blossom", "clay", "chalk"]
LESSONS = [dict(id=f"L{i}", title="أسلوب الخطاب المباشر والابتعاد عن الفلسفة" if i % 2 else "The plan of the week", date=f"2026-11-{i + 1:02d}T10:00:00Z", unit="u", lang="ar",
                subject=dict(id="s", name="التوحيد"), bg=b, color=COLORS[i % len(COLORS)], transcript="",
                notes=dict(title="أسلوب الخطاب المباشر والابتعاد عن الفلسفة" if i % 2 else "The plan of the week", subtitle="خطورة الشرك وأنواعه", sections=[])) for i, b in enumerate(BGS)]
# the words, the picture's own band and ⋮ of every card; and how far apart the colours of the words and of the card are
MEASURE = """() => { const lin = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };
  const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const px = (...cs) => { cv.clearRect(0, 0, 1, 1); for (const c of cs) { cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); } return [...cv.getImageData(0, 0, 1, 1).data]; };
  const L = c => .2126 * lin(c[0]) + .7152 * lin(c[1]) + .0722 * lin(c[2]), page = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  const box = e => { const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; };
  const hit = (a, b) => a[0] < b[2] - 1 && b[0] < a[2] - 1 && a[1] < b[3] - 1 && b[1] < a[3] - 1;
  return [...document.querySelectorAll('#library-list .lb-card')].map(c => { const s = getComputedStyle(c), R = c.getBoundingClientRect(), ph = c.getAttribute('style')?.includes('--pic') ? parseFloat(s.getPropertyValue('--pic-h')) || 96 : 0;
    const words = [...c.querySelectorAll('.lb-open b, .lb-pre, .lb-sub, .lb-meta small')], m = c.querySelector('.lb-more').getBoundingClientRect(), mb = [m.left, m.top, m.right, m.bottom];
    const bgp = px(page, s.backgroundColor); let worst = 99, low = 0;
    for (const w of words) { const col = getComputedStyle(w).color, f = px(page, s.backgroundColor, col), a = L(f), b = L(bgp); worst = Math.min(worst, (Math.max(a, b) + .05) / (Math.min(a, b) + .05)); const wb = w.getBoundingClientRect(); low = Math.max(low, wb.bottom); }
    return { id: c.querySelector('[data-open]').dataset.open, worst: +worst.toFixed(2), onPic: ph ? low > R.bottom - ph + 1 : false, onDots: words.some(w => hit(w.getBoundingClientRect ? box(w) : [], mb) && w.getBoundingClientRect().bottom > m.top + 2), paper: /background-image/.test(c.getAttribute('style') || '') }; }); }"""
SEED = "async ls => { for (const l of ls) await __jn.idb.put(l); }"

async def app(b, lang="en", now=None, store=None, w=360):
    c = await b.new_context(viewport={"width": w, "height": 740}, service_workers="block", timezone_id="Asia/Riyadh", color_scheme="dark")
    st = {"welcomed": True, "opened": True, "uiLang": lang, "notesTab": "files", **(store or {})}
    await c.add_init_script("for (const [k, v] of Object.entries(%s)) if (localStorage.getItem('jn_' + k) === null) localStorage.setItem('jn_' + k, JSON.stringify(v));" % json.dumps(st))
    await c.route(re.compile(r"aladhan|fonts\.g|workers\.dev|quranenc"), lambda r: r.abort())
    pg = await c.new_page(); pg.errs = []; pg.on("pageerror", lambda e: pg.errs.append(str(e)))
    if now: await pg.clock.install(time=datetime.datetime.fromisoformat(now))
    await pg.goto(BASE); await (pg.clock.run_for(2600) if now else pg.wait_for_timeout(1500)); await pg.wait_for_timeout(400)
    return c, pg

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        # 1 the notes, in both languages, in every theme
        for lang in ("en", "ar"):
            c, pg = await app(b, lang); await pg.evaluate(SEED, LESSONS)
            for th in THEMES:
                await pg.evaluate("t => { JN.store.set('theme', t); JundApplyTheme(); JN.show('assistant'); JN.show('library'); }", th); await pg.wait_for_timeout(350)
                m = await pg.evaluate(MEASURE); name = lambda x: BGS[int(x["id"][1:])] + "/" + COLORS[int(x["id"][1:]) % len(COLORS)]
                bad = [(name(x), x["worst"]) for x in m if x["worst"] < 4.5]
                check(len(m) == len(BGS) and not bad, f"{lang} · {th}: the words stand out from the card in {len(m)} cards {bad[:5]}")
                check(not [1 for x in m if x["onPic"]], f"{lang} · {th}: no word stands on a picture {[name(x) for x in m if x['onPic']][:5]}")
                if th == THEMES[0]: check(not [1 for x in m if x["onDots"]], f"{lang}: ⋮ stands beside the words, never on them {[name(x) for x in m if x['onDots']][:5]}")
            check([name(x) for x in m if x["paper"]] and all(BGS[int(x["id"][1:])] in ("dots", "ruled") for x in m if x["paper"]), "only dots and lines run behind the words")
            check(not pg.errs, f"no page errors {pg.errs[:2]}"); await c.close()
        src = pathlib.Path(__file__).parent.parent.joinpath("bg.js").read_text(encoding="utf-8")
        check("'Mosque'" not in src and "a14 14 0 1 0" not in src and "a40 40 0 1 0" not in src and "a18 18 0 1 0" not in src, "no mosque and no crescent among the drawings")

        # 2 the prayer line: a point over each name, and now between the two prayers it is between
        LINE = """() => { const mid = e => { const r = e.getBoundingClientRect(); return r.left + r.width / 2; }, t = [...document.querySelectorAll('#hm-pt .pt-tick')].map(mid), n = [...document.querySelectorAll('#hm-pt .pt-p')].map(mid), now = mid(document.querySelector('#hm-pt .pt-now'));
            const w = [...document.querySelectorAll('#hm-pt .pt-p b')].map(e => { const r = document.createRange(); r.selectNodeContents(e); const q = r.getBoundingClientRect(); return [q.left, q.right]; }).sort((a, b) => a[0] - b[0]);
            return { off: Math.max(...t.map((x, i) => Math.abs(x - n[i]))), order: [...t.map((x, i) => [x, i]), [now, 'now']].sort((a, b) => a[0] - b[0]).map(x => x[1]), touch: w.some((x, i) => i && x[0] < w[i - 1][1] + 2) }; }"""
        for lang in ("en", "ar"):
            for at, want in (("03:10", ["now", 0, 1, 2, 3, 4]), ("12:57", [0, 1, "now", 2, 3, 4]), ("16:30", [0, 1, 2, "now", 3, 4]), ("23:30", [0, 1, 2, 3, 4, "now"])):
                c, pg = await app(b, lang, f"2026-12-22T{at}:00+03:00"); r = await pg.evaluate(LINE); o = r["order"][::-1] if lang == "ar" else r["order"]
                check(r["off"] < 2 and o == want and not r["touch"], f"{lang} · {at}: each point is over its prayer, now is in its place, the times do not touch ({r})"); await c.close()

        for lang, w, size in (("en", 320, "m"), ("en", 360, "xl"), ("ar", 320, "xl")):
            c, pg = await app(b, lang, "2026-12-22T12:57:00+03:00", {"textSize": size}, w); r = await pg.evaluate(LINE)
            check(r["off"] < 2 and not r["touch"], f"{lang} · {w} wide, words {size}: the five times do not touch ({r})"); await c.close()

        # 3 the ☰ menu: Arabic and English names begin at the same edge; a link is named by what it is
        chats = [{"id": f"c{i}", "title": t, "t": 1766395000000 - i, "summary": s, "log": [{"who": "me", "text": "x"}]} for i, (t, s) in enumerate([
            ("Send me today's timetable", "User requested today's timetable and the prayer times for Makkah"), ("https://youtu.be/12IVOM1pccw?si=abc", "المستخدم طلب تفريغ فيديو يوتيوب طويل وتم تقديم الخطوات"), ("📎 فرغ لي", "This request was interrupted before it finished")])]
        for lang in ("en", "ar"):
            c, pg = await app(b, lang, store={"chats": chats}); await pg.evaluate(SEED, [LESSONS[0], {**LESSONS[1], "subject": {"id": "g", "name": "General"}}]); await pg.evaluate("JundDrawer.open()"); await pg.wait_for_timeout(500)
            e = await pg.evaluate("""side => { const out = {}; for (const [k, q] of [['projects', '#dr-projects .dr-t'], ['chats', '#dr-chats .dr-t > b']]) out[k] = [...document.querySelectorAll(q)].map(x => { const r = document.createRange(); r.selectNodeContents(x); const b = r.getBoundingClientRect(), e = x.getBoundingClientRect(); return Math.round(side === 'left' ? Math.max(b.left, e.left) : Math.min(b.right, e.right)); }); return out; }""", "right" if lang == "ar" else "left")
            check(all(max(v) - min(v) <= 5 for v in e.values()), f"{lang}: the names in the menu begin at one edge ({e})")
            t = await pg.inner_text("#dr-chats"); check("youtu.be" not in t and ("YouTube video" in t or "مقطع يوتيوب" in t) and "interrupted" not in t, f"{lang}: a link is called by what it is, and no line speaks of a fault ({t[:90]!r})"); await c.close()

        # 4 the Quran page carries no instructions
        c, pg = await app(b, "en", store={"quranSet": {"mode": "mushaf"}}); await pg.evaluate("JundQuran.open(2, 177)"); await pg.wait_for_selector("#mp-view", timeout=12000); await pg.wait_for_timeout(300)
        check("Tap the page" not in await pg.inner_text("#mp-view"), "the Quran page is free of instructions"); await c.close()

        # 5 the word of the day belongs to the phone's own day: 00:30 in Makkah is already the new day
        c, pg = await app(b, "en", "2026-12-23T00:30:00+03:00", {"dailySeen": "2026-12-22", "dailyForce": True}); await pg.clock.run_for(2500); await pg.wait_for_timeout(900)
        check(await pg.locator("dialog.dw[open]").count() == 1 and await pg.evaluate("JN.store.get('dailySeen')") == "2026-12-23", "after midnight the new word of the day comes at once"); await c.close()
        await b.close()
    print("\nALL PASSED" if not fails else f"\n{len(fails)} FAILED"); sys.exit(1 if fails else 0)
asyncio.run(main())
