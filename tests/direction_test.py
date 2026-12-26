"""Every line faces its own way: Arabic from the right and English from the left, whatever the language of the app, on every
page; only words can be selected (never the app's own buttons), nothing of the app can be dragged out, and no words show
through under the buttons at the top.
  python3 tests/direction_test.py http://localhost:8765/ [-v]"""
import asyncio, datetime, json, re, sys
from playwright.async_api import async_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/"
bad = []
def ok(c, name, more=""):
    print(("PASS " if c else "FAIL ") + name + ("" if c else "  — " + (more if isinstance(more, str) else json.dumps(more, ensure_ascii=False, indent=1)))[:6000])
    bad.extend([] if c else [name])
A, E = "راجع «كتاب التوحيد» (الباب ٣).", 'Read "Riyad as-Salihin" (chapter 3).'
A2, E2 = "قال ﷺ: «اقرءوا القرآن فإنه يأتي يوم القيامة شفيعًا لأصحابه» — رواه مسلم (رياض الصالحين ٩٩١)", '"Read the Qur\'an, for it will come as an intercessor for its companions." (Muslim)'
VERSE = "﴿قُل لَّن يُصِيبَنَآ إِلَّا مَا كَتَبَ ٱللَّهُ لَنَا هُوَ مَوۡلَىٰنَاۚ وَعَلَى ٱللَّهِ فَلۡيَتَوَكَّلِ ٱلۡمُؤۡمِنُونَ﴾ [التوبة: ٥١]"
MEAN = '"Say, "Never will we be struck except by what Allah has decreed for us; He is our protector." And upon Allah let the believers rely."'
ANSWER = f"""Here are three choices for your post:

### الخيار الأول: عن القرآن
**العربية:**
> {A2}

**English:**
{E2}

---

**الخيار الثالث: عن القرب من الله والتوكل عليه**

**العربية:**
> {VERSE}

**English:**
{MEAN}

1. First, choose one of them.
2. ثم اكتبها بخطك (بلون ذهبي).

3. Then post it (after Isha).

- {A}
- {E}

| العربية | English |
|---|---|
| الصبر (١) | Patience (1) |"""
def seeds(lang):
    ev = [dict(id=f"e{i}", title=t, type=ty, date=d, time=tm, repeat="none", remind=30, notes=n) for i, (t, ty, d, tm, n) in enumerate([
        (A, "class", "2026-12-22", "14:00", E), (E, "class", "2026-12-22", "16:00", A), (A, "task", "2026-12-22", "18:30", ""), (E, "task", "2026-12-22", "19:30", ""), (A, "exam", "2026-12-29", "10:00", ""), (E, "exam", "2026-12-30", "10:00", ""), (A, "task", "2026-12-20", "", ""), (E, "task", "2026-12-20", "", "")])]
    chat = lambda i, q, a, s: dict(id=i, t=1782100000000 + int(i[1:]), title=q, summary=s, log=[dict(who="me", text=q), dict(who="ai", text=a)])
    return dict(welcomed=True, opened=True, uiLang=lang, dailyWord=False, city="Makkah", me=dict(name="عبد الله" if lang == "ar" else "Ali", use="study"), tabWorship=True, events=ev,
        habits=[dict(id="h1", name=A, time="05:45", target="5 (pages)"), dict(id="h2", name=E, time="", target="٥ (صفحات)")],
        goals=[dict(id="g1", title=A, why=E, due="2027-02-01", status="active", imp=True, urg=True, steps=[dict(id="s1", t=E), dict(id="s2", t=A)], habitIds=[], created="2026-12-01"), dict(id="g2", title=E, why=A, due="", status="active", steps=[dict(id="s3", t=A)], habitIds=[], created="2026-12-01")],
        countdowns=[dict(id="c1", title=A, date="2027-01-10"), dict(id="c2", title=E, date="2027-01-12")], chats=[chat("c5", A, E, E), chat("c4", E, A, A)],
        studioSaved=[A, E])
def lesson(i, lang, a, e):
    return dict(id=i, unit=a, date="2026-12-21T08:00:00Z", subject=dict(id="s" + i, name=a, place=e), lang=lang, transcript=f"{a}\n{e}\n{a}", cards=[dict(q=a, a=e), dict(q=e, a=a)], quiz=[dict(q=a, options=[a, e, "نعم.", "Yes."], answer=0, why=e)],
        notes=dict(title=a, subtitle=e, sections=[dict(heading=a, blocks=[dict(t="text", text=a), dict(t="text", text=e), dict(t="def", title=e, text=a), dict(t="rule", text=e), dict(t="quote", text=e, by=a), dict(t="quote", text=a, by=e), dict(t="verse", text=VERSE.strip("﴿"), ref="[التوبة: ٥١]"), dict(t="list", title=e, items=[a, e]), dict(t="flow", title=a, steps=[a, e]), dict(t="table", title=e, headers=["العربية (١)", "English (1)"], rows=[[a, e]])]), dict(heading=e, blocks=[dict(t="explain", text=e)])],
                   mindmap=[], report=dict(inferred=[a, e], maybe_wrong=[e]), appendix=dict(vocab=[dict(term="الصبر (١)", meaning="Patience (1)")])))
PAGES = [("today", "JN.show('assistant')"), ("side menu", "JundDrawer.open()"), ("search", "JundSearch.open(); setTimeout(() => { const q = document.querySelector('#sr-q'); q.value = 'Riyad'; q.dispatchEvent(new Event('input', { bubbles: true })); }, 150)"), ("search in Arabic", "JundSearch.open(); setTimeout(() => { const q = document.querySelector('#sr-q'); q.value = 'التوحيد'; q.dispatchEvent(new Event('input', { bubbles: true })); }, 150)"),
    ("all notes", "JN.show('library'); JundNotes.setSeg('all')"), ("my notes", "JundKeep.open()"), ("one note", "JundKeep.open(); setTimeout(() => JundKeep.edit('K1'), 150)"), ("one list", "JundKeep.open(); setTimeout(() => JundKeep.edit('K2'), 150)"), ("lessons", "JN.show('library'); JundNotes.setSeg('files')"), ("recordings", "JN.show('recordings')"),
    ("an Arabic lesson", "JN.allLessons().then(async l => { await JN.openLesson(l.find(x => x.id === 'L1')); document.querySelector('.tab[data-tab=notes]').click(); })"), ("its report", "JN.allLessons().then(async l => { await JN.openLesson(l.find(x => x.id === 'L1')); document.querySelector('.tab[data-tab=report]').click(); })"), ("an English lesson", "JN.allLessons().then(async l => { await JN.openLesson(l.find(x => x.id === 'L2')); document.querySelector('.tab[data-tab=notes]').click(); })"), ("its report ", "JN.allLessons().then(async l => { await JN.openLesson(l.find(x => x.id === 'L2')); document.querySelector('.tab[data-tab=report]').click(); })"),
    ("flashcards", "JundStudy.review('L1').then?.(() => 0); setTimeout(() => document.querySelector('#f-ans')?.click(), 200)"), ("flashcards 2", "JundStudy.review('L2').then?.(() => 0); setTimeout(() => document.querySelector('#f-ans')?.click(), 200)"), ("quiz", "JN.allLessons().then(l => { JundStudy.quiz(l.find(x => x.id === 'L1')); document.querySelector('.qopt')?.click(); })"), ("quiz 2", "JN.allLessons().then(l => { JundStudy.quiz(l.find(x => x.id === 'L2')); document.querySelector('.qopt')?.click(); })"),
    ("agenda", "JN.show('calendar'); document.querySelector('[data-m=agenda]')?.click()"), ("week", "JN.show('calendar'); document.querySelector('[data-m=week]').click()"), ("month", "JN.show('calendar'); document.querySelector('[data-m=month]').click()"), ("tasks", "JN.show('calendar'); document.querySelector('[data-m=tasks]').click()"),
    ("goals and habits", "JundHub.open('plan')"), ("goals", "JundGoals.open(); document.querySelectorAll('.gl-card:not(.open) .gl-ttl').forEach(b => b.click())"), ("habits", "JundHabits.open()"), ("evening check-in", "JundCheckin.open()"), ("countdowns", "JundCount.open('list')"), ("reminders", "JN.show('inbox')"), ("left to do", "JN.show('pending')"),
    ("worship", "JundHub.open('worship')"), ("adhkar", "JundAdhkar.open()"), ("one adhkar", "JundAdhkar.open('morning')"), ("quran", "JundQuran.open()"), ("islam", "JundIslam.open()"), ("tools", "JundHub.open('tools')"), ("alarm", "JundAlarm.open()"), ("planner", "JundStudy.planner()"), ("me", "JN.show('me')"), ("settings", "JN.show('settings')"), ("word of the day", "JundDaily.open()"), ("a question", "JundConfirm('" + A + "', { list: ['" + E.replace('"', '\\"') + "', '" + A + "'] })")]
# the way a text should face: the first letters decide; a single English name before an Arabic sentence does not turn it round
LINT = r"""() => { const AR = /[\u0590-\u065F\u066E-\u06EF\u06FA-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC]/, LT = /[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u024F\u0400-\u04FF]/, ch = c => AR.test(c) ? 'rtl' : LT.test(c) ? 'ltr' : '';
  const want = t => { let f = ''; for (const c of t) if ((f = ch(c))) break; if (f !== 'ltr') return f; const w = t.split(/\s+/).map(x => ch([...x].find(ch) || '')), a = w.filter(x => x === 'rtl').length, l = w.filter(x => x === 'ltr').length, lead = w.filter(x => x).indexOf('rtl'); return lead > 0 && lead < 4 && a >= 2 * l ? '' : 'ltr'; };
  const seen = e => { const r = e.getClientRects(); if (!r.length) return false; const s = getComputedStyle(e); return s.visibility !== 'hidden' && +s.opacity !== 0; };
  const top = [...document.querySelectorAll('dialog[open]')].filter(e => e.getClientRects().length).pop() || document.body, inl = e => /^(inline|contents|ruby)/.test(getComputedStyle(e).display) && !/^inline-(block|flex|grid|table)/.test(getComputedStyle(e).display);
  const own = e => { let t = ''; for (const n of e.childNodes) { if (n.nodeType === 3) t += n.textContent; else if (n.nodeType === 1 && seen(n) && inl(n)) t += n.tagName === 'BR' ? '\n' : n.hasAttribute('dir') || n.tagName === 'BDI' ? '\u2068' + '' : own(n); else if (n.nodeType === 1) t += ' '; } return t.replace(/\u2068[^\u2069\u2068]*\u2069/g, ' '); };
  const out = [];
  for (const e of [top, ...top.querySelectorAll('*')]) { if (e.closest('[hidden], svg, select, script, style, textarea, input, #sky, #measure, .sr-only') || !seen(e)) continue; if (inl(e) && !e.hasAttribute('dir') && e.tagName !== 'BDI') continue;
    const s = getComputedStyle(e); for (const t of (s.unicodeBidi === 'plaintext' ? [] : /^pre/.test(s.whiteSpace) || e.querySelector(':scope > br') ? own(e).split('\n') : [own(e)]).map(x => x.trim()).filter(Boolean)) { const w = want(t); if (!w || w === s.direction) continue;
      const one = e.getBoundingClientRect().height < 2 * parseFloat(s.fontSize) * 1.7; if (one && /^[\p{L}\p{M}'’ \-]+$/u.test(t)) continue;   // one plain word or name reads the same both ways
      out.push(`${w === 'rtl' ? 'Arabic laid out as English' : 'English laid out as Arabic'}: <${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${e.className && e.className.baseVal === undefined ? '.' + String(e.className).trim().replace(/\s+/g, '.') : ''}> in ${e.parentElement?.className || e.parentElement?.id || e.parentElement?.tagName}: ${t.replace(/\s+/g, ' ').slice(0, 70)}`); } }
  return [...new Set(out)]; }"""
CHAT = """() => { const m = document.querySelector('.msg.ai .md'), css = getComputedStyle, x = [...m.querySelectorAll('p')].map(p => p.textContent);
  return { quotes: [...m.querySelectorAll('blockquote')].map(b => [css(b).direction, parseFloat(css(b).borderRightWidth) > 0 && !parseFloat(css(b).borderLeftWidth)]), nums: [...m.querySelectorAll('ol')].map(o => [css(o).direction, o.start]), nested: x.find(t => t.includes('Never will')), verse: css(m.querySelector('.md-v')).fontFamily.includes('Mustatar Quran') }; }"""
TOUCH = """() => { const u = s => [...document.querySelectorAll(s)].map(e => getComputedStyle(e).userSelect), d = s => { const e = new DragEvent('dragstart', { bubbles: true, cancelable: true }); document.querySelector(s).dispatchEvent(e); return e.defaultPrevented; };
  return [u('.tabbar button, .topbar button, .as-dock button, .chip-b').every(x => x === 'none'), u('.msg.ai p').every(x => x !== 'none'), u('#as-text')[0], d('.tabbar button'), d('.msg.ai p'), d('#as-text')]; }"""
BARS = r"""() => { const a = c => { const k = document.createElement('canvas').getContext('2d'); k.fillStyle = c; k.fillRect(0, 0, 1, 1); return k.getImageData(0, 0, 1, 1).data[3] / 255; }, b = document.querySelector('.topbar'), s = getComputedStyle(b), p = getComputedStyle(b, '::before'), g = p.content !== 'none' && +p.opacity === 1 ? (p.backgroundImage.match(/(?:rgba?|color|oklab|oklch|lab)\([^()]*\)/) || ['transparent'])[0] : 'transparent';
  return [Math.max(a(s.backgroundColor), a(g)), a(getComputedStyle(document.querySelector('.as-dock .as-input')).backgroundColor)]; }"""
MARKS = """async () => { await JundSources.load(); const v = JundSources.verse(2, 10).text; JN.store.set('chats', [{ id: 'cy', t: Date.now(), title: 'x', log: [{ who: 'me', text: 'x' }, { who: 'ai', text: '> ﴿فِي قُلُوبِهِم مَّرَضٞ فَزَادَهُمُ ٱللَّهُ مَرَضٗاۖ وَلَهُمۡ عَذَابٌ أَلِيمُۢ﴾ [البقرة: ١٠]' }] }]); JundAssistant.openChat('cy');
  return [v, document.querySelector('.msg.ai').textContent, JN.oldMarks('لَهٗ مَا فِی السَّمٰوٰتِ'), (await JundSources.audit('﴿' + v + '﴾ [البقرة: ١٠]')).bad.length]; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for lang in ("en", "ar"):
            c = await b.new_context(viewport=dict(width=390, height=844), color_scheme="dark", service_workers="block", timezone_id="Asia/Riyadh", is_mobile=True, has_touch=True)
            await c.add_init_script("for (const [k, v] of Object.entries(%s)) if (localStorage.getItem('jn_' + k) === null) localStorage.setItem('jn_' + k, JSON.stringify(v));" % json.dumps(seeds(lang), ensure_ascii=False))
            await c.route(re.compile(r"^https?://(?!localhost|127\.0\.0\.1)"), lambda r: r.abort())
            pg = await c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e))); await pg.clock.set_fixed_time(datetime.datetime.fromisoformat("2026-12-22T12:57:00+03:00"))
            await pg.goto(URL); await pg.wait_for_function("window.JundSky && window.JundHub && window.JundQuran && window.JundKeep && window.JundStudy")
            await pg.evaluate("async ([a, b, A, E]) => { await __jn.idb.put(a); await __jn.idb.put(b); await JundKeep.save({ id: 'K1', title: A, text: E + '\\n' + A + '\\n\\n' + E, labels: ['فقه (١)', 'Fiqh (1)'], color: '' }); await JundKeep.save({ id: 'K2', title: E, text: '', items: [{ t: A, done: false }, { t: E, done: false }, { t: A, done: true }], labels: [], color: '' }); }", [lesson("L1", "ar", A, E), lesson("L2", "en", E, A), A, E]); await pg.wait_for_timeout(500)
            for name, js in PAGES:
                await pg.evaluate("() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); JundDrawer.close?.(); JundSearch.close?.(); JN.show('assistant'); }"); await pg.wait_for_timeout(260)
                await pg.evaluate("() => {" + js + "}"); await pg.wait_for_timeout(700); l = await pg.evaluate(LINT); ok(not l, f"{lang}: “{name.strip()}”: every line faces its own way", l)
            # an answer in two languages, as he had it on 26 December
            await pg.evaluate("t => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); JN.store.set('chats', [{ id: 'cx', t: Date.now(), title: 'x', log: [{ who: 'me', text: 'اكتب لي منشورًا (بالعربية).\\nAnd in English (please).' }, { who: 'ai', text: t }] }]); JN.show('assistant'); JundAssistant.openChat('cx'); }", ANSWER); await pg.wait_for_timeout(600)
            l = await pg.evaluate(LINT); ok(not l, f"{lang}: an answer in two languages: every line faces its own way", l)
            r = await pg.evaluate(CHAT)
            ok(r["quotes"] == [["rtl", True]] * 2, f"{lang}: an Arabic quotation has its line on the right", r["quotes"]); ok(r["nums"] == [["ltr", 1], ["rtl", 2], ["ltr", 3]], f"{lang}: a numbered list keeps its numbers, each item on its own side", r["nums"])
            ok("“Say, ‘Never" in r["nested"] and "protector.’ And" in r["nested"] and r["nested"].endswith("rely.”"), f"{lang}: a quotation inside a quotation has its own marks", r["nested"]); ok(r["verse"], f"{lang}: a verse is in the letters of the Mushaf")
            # what is copied is clean: no **, # or > signs
            await pg.evaluate("() => { window.__c = ''; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async t => { window.__c = t; } } }); [...document.querySelectorAll('[data-ti] [data-t=copy]')].at(-1).click(); }"); await pg.wait_for_timeout(200)
            t = await pg.evaluate("__c"); ok("قُل لَّن" in t and not re.search(r"^>|\*\*|^#", t, re.M), f"{lang}: a copied answer has no signs in it", t[:300])
            # “Select all” takes the words only; nothing of the app is selected or dragged out
            t = await pg.evaluate("() => { document.activeElement?.blur?.(); getSelection().selectAllChildren(document.body); const t = getSelection().toString(); getSelection().removeAllRanges(); return t; }"); labels = await pg.evaluate("[...document.querySelectorAll('.tabbar button, .topbar button, .as-dock button')].map(b => b.innerText.trim()).filter(Boolean)")
            ok("الخيار الثالث" in t and not any(re.search(rf"^{re.escape(x)}$", t, re.M) for x in labels), f"{lang}: “Select all” takes the words, not the app's buttons", [t[-200:], labels])
            r = await pg.evaluate(TOUCH); ok(r == [True, True, "text", True, True, False], f"{lang}: tabs and buttons cannot be selected or dragged; words can be selected", r)
            # nothing is seen through under the buttons at the top or under the writing box
            await pg.evaluate("scrollTo(0, 300)"); await pg.wait_for_timeout(600); r = await pg.evaluate(BARS); ok(r[0] >= .97 and r[1] == 1, f"{lang}: words do not show through under the top buttons or the writing box", r)
            # the open tanween of the Mushaf, in new answers and in saved ones (Urdu writing is left alone)
            r = await pg.evaluate(MARKS); ok(not re.search("[\u0656\u0657\u065E]", r[0] + r[1]) and "\u08F1" in r[0] and "\u08F1" in r[1] and "\u0657" in r[2] and not r[3], f"{lang}: the vowel signs of a verse are the right ones, in new and in saved answers", r)
            ok(not errs, f"{lang}: no page errors", errs[:3]); await c.close()
        await b.close()
    print("ALL PASSED" if not bad else f"FAILED: {len(bad)}"); sys.exit(1 if bad else 0)
asyncio.run(main())
