"""The pages inside the pages, on a small phone, in both languages and both looks: nothing wider than the phone, no button
cut or lost, no English left in Arabic, one lit tab, and no crescent, mosque or beads as decoration.
  python3 tests/inner_pages_test.py http://localhost:8765/"""
import asyncio, datetime, json, re, sys
from playwright.async_api import async_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/"
bad = []
def ok(c, name, more=""):
    if not c or "-v" in sys.argv or ": page" not in name: print(("PASS " if c else "FAIL ") + name + ("" if c else f"  — {more}"))
    bad.extend([] if c else [name])
EVENTS = [dict(id="e1", title="درس الفقه", type="class", date="2026-12-20", time="08:00", repeat="weekly", remind=30, notes=""), dict(id="e4", title="اتصل بالبنك", type="task", date="2026-12-22", time="18:30", repeat="none", remind=30, notes=""),
          dict(id="e5", title="اختبار النحو", type="exam", date="2026-12-29", time="10:00", repeat="none", remind=60, notes=""), dict(id="e6", title="أرسل التقرير", type="task", date="2026-12-20", time="", repeat="none", remind=0, notes="")]
HABITS = [dict(id="h1", name="ورد القرآن", time="05:45"), dict(id="h2", name="المشي نصف ساعة", time="")]
LESSON = dict(id="L1", title="العقيدة الطحاوية", unit="العقيدة الطحاوية", date="2026-11-21T08:00:00Z", subject=dict(id="aq", name="العقيدة"), lang="ar", transcript="نص الدرس", notes=dict(title="العقيدة الطحاوية", subtitle="", lang="ar", sections=[dict(title="المتن", blocks=[dict(type="text", text="نص الدرس")])]))
PAGES = [("today", "JN.show('assistant')"), ("lesson", "JN.allLessons().then(l => JN.openLesson(l[0]))"), ("recordings", "JN.show('recordings')"), ("agenda", "JN.show('calendar')"), ("week", "JN.show('calendar'); document.querySelector('[data-m=week]').click()"),
         ("month", "JN.show('calendar'); document.querySelector('[data-m=month]').click()"), ("tasks", "JN.show('calendar'); document.querySelector('[data-m=tasks]').click()"), ("goals and habits", "JundHub.open('plan')"), ("habits", "JundHabits.open()"), ("countdowns", "JundCount.open('list')"), ("timer", "JundCount.open('timer')"),
         ("reminders", "JN.show('inbox')"), ("left to do", "JN.show('pending')"), ("worship", "JundHub.open('worship')"), ("quran", "JundQuran.open()"), ("adhkar", "JundAdhkar.open()"), ("one adhkar", "JundAdhkar.open('morning')"), ("islam", "JundIslam.open()"), ("tools", "JundHub.open('tools')"), ("alarm", "JundAlarm.open()"),
         ("focus", "JundFeatures.openFocus()"), ("planner", "JundStudy.planner()"), ("me", "JN.show('me')"), ("settings", "JN.show('settings')"), ("studio", "JN.show('studio')"), ("my tools", "JundHub.open('tools')"), ("translate and correct", "JundTranslate.open()"), ("place", "JundSky.enter()")]
LINT = """() => { const out = [], ar = window.ZadLang === 'ar', W = innerWidth, ok = /^(?:🌐 English|Mustatar|Google|Drive|Evernote|Notion|Samsung|Keep|PDF|Word|Aa|Studio|Inter|English|IBM|Tajawal|Cairo|Almarai|Noto|Rubik|iPhone|Android|OK|AI)/;
  const top = [...document.querySelectorAll('dialog[open], #sky-in')].filter(e => e.getClientRects().length).pop() || document.body;
  if (document.documentElement.scrollWidth > W + 1) out.push('the page is wider than the phone: ' + document.documentElement.scrollWidth);
  for (const e of top.querySelectorAll('*')) { if (!e.getClientRects().length || e.closest('[hidden], svg, select, option, #sky')) continue; const r = e.getBoundingClientRect(), s = getComputedStyle(e); if (s.visibility === 'hidden' || +s.opacity === 0) continue;
    const own = [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim();
    let p = e.parentElement, roll = false; while (p && p !== document.body) { if (/auto|scroll/.test(getComputedStyle(p).overflowX)) { roll = true; break; } p = p.parentElement; }
    if (!roll && (own || e.tagName === 'BUTTON') && (r.right > W + 2 || r.left < -2)) out.push('off the screen: ' + (own || e.id || e.className).slice(0, 40));
    if (!ar && /^[\\d(]+\\s*[a-z]{2}/i.test(own) && s.direction === 'rtl') out.push('turned around: ' + own.slice(0, 40));   // “4 days late” beside an Arabic title must not read “days late 4”
    if (own && e.scrollWidth > e.clientWidth + 3 && s.overflowX === 'hidden' && s.textOverflow !== 'ellipsis') out.push('cut: ' + own.slice(0, 40));
    if (/🌙|🕌|🕋|📿|🏮|🕯|☪/u.test(own) && !e.closest('.qb-arrow, #qb-big')) out.push('decoration: ' + own.slice(0, 30));
    if (ar && /[A-Za-z]{3,}/.test(own) && !/[\\u0621-\\u064A]/.test(own) && !ok.test(own) && !/\\.(?:com|net|org|sa|chat)/.test(own) && !e.closest('#screen-settings, .sky-by, [dir=ltr]')) out.push('English in Arabic: ' + own.slice(0, 50));
    if (e.tagName === 'BUTTON' && r.width < 26 && !e.classList.contains('link')) out.push('squeezed button: ' + (e.getAttribute('aria-label') || own || e.id)); }
  for (const e of top.querySelectorAll('input:not([type=hidden]):not([type=file]), select, textarea, button, [role=button]')) { if (!e.getClientRects().length || e.closest('[hidden], [aria-hidden=true]')) continue;   // a person who cannot see hears a name for each thing he can press or fill
    const name = (e.getAttribute('aria-label') || e.title || e.placeholder || (e.labels ? [...e.labels].map(l => l.textContent).join('') : '') || (e.matches('button, [role=button]') ? e.textContent : '') || '').trim(); if (!name && !e.getAttribute('aria-labelledby')) out.push('no name: ' + (e.id || e.className || e.outerHTML.slice(0, 60))); }
  return [...new Set(out)].slice(0, 8); }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for lang, scheme in (("ar", "dark"), ("en", "light")):
            c = await b.new_context(viewport=dict(width=360, height=740), color_scheme=scheme, service_workers="block", timezone_id="Asia/Riyadh", is_mobile=True, has_touch=True)
            seed = dict(welcomed=True, opened=True, uiLang=lang, dailyWord=False, city="Makkah", events=EVENTS, habits=HABITS, me=dict(name="عبد الله" if lang == "ar" else "Ali", use="study"), tabWorship=True)
            await c.add_init_script("for (const [k, v] of Object.entries(%s)) if (localStorage.getItem('jn_' + k) === null) localStorage.setItem('jn_' + k, JSON.stringify(v));" % json.dumps(seed, ensure_ascii=False))
            await c.route(re.compile(r"^https?://(?!localhost|127\.0\.0\.1)"), lambda r: r.abort())
            pg = await c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e))); await pg.clock.set_fixed_time(datetime.datetime.fromisoformat("2026-12-22T12:57:00+03:00"))
            await pg.goto(URL); await pg.wait_for_function("window.JundSky && window.JundHub && window.JundQuran"); await pg.evaluate("async l => { await __jn.idb.put(l); }", LESSON); await pg.wait_for_timeout(500)
            lit = {}
            for name, js in PAGES:
                await pg.evaluate("() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); if (JundSky.inside()) JundSky.leave(); JN.show('assistant'); }"); await pg.wait_for_timeout(80)
                await pg.evaluate("() => {" + js + "}"); await pg.wait_for_timeout(420)
                l = await pg.evaluate(LINT); ok(not l, f"{lang}, {scheme}: page “{name}” is whole", l)
                lit[name] = await pg.evaluate("[...document.querySelectorAll('.tabbar .on')].map(x => x.dataset.nav).join()")
                if name == "studio":
                    k = await pg.evaluate("[...document.querySelectorAll('.sx-bottom button')].filter(b => b.getClientRects().length).map(b => [getComputedStyle(b).color, b.className])"); ok(k and all(("0, 0, 0" in x) == ("primary" in cl) for x, cl in k), f"{lang}, {scheme}: Studio's buttons are readable on its dark page", k)
                if name == "focus": f = await pg.evaluate("[...document.querySelectorAll('#focus-subject option')].map(o => o.value)"); ok("العقيدة" in f and len(f) == 2, f"{lang}: the focus timer lists his own subjects only", f)
                if name == "week": w = await pg.evaluate("(() => { const b = document.querySelector('.tt-dn.today b'), s = getComputedStyle(b); return [s.color, s.backgroundColor]; })()"); ok(w[0] != w[1], f"{lang}: today's number can be read in the week", w)
                if name == "month": g = await pg.evaluate("(() => { const d = document.querySelector('.cal-day.today'), h = d.querySelector('.hd').getBoundingClientRect(), o = d.querySelector('.dots').getBoundingClientRect(), c = d.getBoundingClientRect(); return o.top >= h.bottom - 1 && h.bottom <= c.bottom; })()"); ok(g, f"{lang}: in the month the Hijri day and the dots do not sit on each other")
            ok(lit["left to do"] == "calendar" and lit["reminders"] == "calendar" and lit["recordings"] == "library" and lit["adhkar"] == "worship", f"{lang}: the right tab is lit", lit)
            # an empty writing box starts from the side of the app's language; what is written in it then decides for itself
            r = await pg.evaluate("[...document.querySelectorAll('input[dir=auto][placeholder], textarea[dir=auto][placeholder]')].filter(e => !e.value && e.placeholder).map(e => [e.id, getComputedStyle(e).direction])"); side = "rtl" if lang == "ar" else "ltr"; ok(len(r) > 8 and all(d == side for _, d in r), f"{lang}: the hint of every empty box starts from the {'right' if lang == 'ar' else 'left'}", [x for x in r if x[1] != side][:5])
            r = await pg.evaluate("(() => { const t = document.querySelector('#as-text'), v = t.value, d = []; for (const w of ['Hello', 'سلام']) { t.value = w; d.push(getComputedStyle(t).direction); } t.value = v; return d; })()"); ok(r == ["ltr", "rtl"], f"{lang}: what is written keeps its own side", r)
            # the ring around a button is for keys only
            await pg.evaluate("JundCount.open('list')"); await pg.touchscreen.tap(180, 300); r = await pg.evaluate("getComputedStyle(document.activeElement).outlineStyle"); ok(r == "none", f"{lang}: no ring after a touch", r)
            await pg.keyboard.press("Tab"); r = await pg.evaluate("getComputedStyle(document.activeElement).outlineStyle"); ok(r != "none", f"{lang}: a ring when moving with keys", r)
            ok(not errs, f"{lang}: no page errors", errs[:2]); await c.close()
        await b.close()
    print("ALL PASSED" if not bad else f"FAILED: {len(bad)}"); sys.exit(1 if bad else 0)
asyncio.run(main())
