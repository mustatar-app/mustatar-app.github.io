# The Quran in "My worship": read page by page, search (Uthmani and ordinary spelling, 2:255, juz, page, meaning),
# bookmark, colour and note a verse, tafsir and translation, listen verse by verse, send a verse to Studio.
# Discover Islam on its own on the Me page and in the side menu. The Qibla from exactly where you are.
import asyncio, sys, os
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/'
SIL = open(os.path.join(os.path.dirname(__file__), 'silence.mp3'), 'rb').read()
fails = []
def check(ok, w): print(("PASS " if ok else "FAIL ") + w); (None if ok else fails.append(w))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        c = await b.new_context(service_workers="block", viewport={"width": 390, "height": 844},
                                geolocation={"latitude": 21.4050, "longitude": 39.8880, "accuracy": 15}, permissions=["geolocation"])
        await c.add_init_script("if (!sessionStorage.x) { sessionStorage.x = 1; localStorage.clear(); localStorage.setItem('jn_uiLang', JSON.stringify('ar')); localStorage.setItem('jn_welcomed','true'); localStorage.setItem('jn_opened','true'); }")
        played = []
        async def audio(route):
            played.append(route.request.url); await route.fulfill(status=200, body=SIL, headers={"content-type": "audio/mpeg", "access-control-allow-origin": "*"})
        await c.route("**/everyayah.com/**", audio)
        pg = await c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(BASE); await pg.wait_for_timeout(1500)

        # Discover Islam outside; the Quran inside My worship
        await pg.evaluate("JN.show('me')"); await pg.wait_for_timeout(300)
        check(await pg.locator('#screen-me #me-islam').count() == 1, "Discover Islam has its own place on the Me page")
        await pg.click('#screen-me [data-hub=worship]'); await pg.wait_for_timeout(300)
        rows = await pg.evaluate("[...document.querySelectorAll('#screen-hub .hub-row b')].map(b => b.innerText)")
        check(rows[0] == 'القرآن الكريم' and 'القرآن مع المعاني' not in rows and 'تعرّف على الإسلام' not in rows and 'الأذكار' in rows and 'القبلة' in rows, f"My worship: the Mushaf and the Quran with meanings first, then adhkar, tasbeeh, Qibla; Discover Islam moved out ({rows})")
        await pg.evaluate("JN.show('me')"); await pg.click('#me-islam'); await pg.wait_for_timeout(400)
        check(await pg.evaluate("!document.querySelector('#screen-islam').hidden && !document.querySelector('.hub-strip')"), "Discover Islam opens straight from Me")
        await pg.evaluate("JundDrawer.open()"); await pg.wait_for_timeout(300)
        check(await pg.locator('.dr-main [data-islam]').count() == 1, "…and from the side menu")
        await pg.evaluate("document.querySelector('.dr-x').click()"); await pg.wait_for_timeout(200)

        # the list
        await pg.evaluate("JundQuran.open()"); await pg.wait_for_timeout(1500)
        check(await pg.locator('#q-list .q-row').count() == 114, "all 114 surahs are listed")
        check(await pg.locator('#screen-quran > .q-modes [data-mode]').count() == 3, "three ways to read: Mushaf, translation, tafsir")
        await pg.click('[data-tab=juz]'); await pg.wait_for_timeout(200)
        check(await pg.locator('#q-list .q-row').count() == 30, "and the 30 ajza'")

        # search
        r = await pg.evaluate("JundQuran.search('٢:٢٥٥')"); check(r['refs'][:1] == [{'s': 2, 'a': 255}], "2:255 jumps to Ayat al-Kursi")
        r = await pg.evaluate("JundQuran.search('البقرة ٢٥٥')"); check({'s': 2, 'a': 255} in r['refs'], "so does 'البقرة ٢٥٥'")
        r = await pg.evaluate("JundQuran.search('juz 30')"); check({'juz': 30} in r['refs'], "juz 30")
        r = await pg.evaluate("JundQuran.search('صفحة ٥٠')"); check({'page': 50} in r['refs'], "page 50")
        for q, want in [('الصلاة', [2, 3]), ('الرحمن', [55, 1]), ('ذلك الكتاب', [2, 2]), ('إبراهيم', [2, 124]), ('على كل شيء قدير', [2, 20])]:
            r = await pg.evaluate("q => JundQuran.search(q)", q)
            check({'s': want[0], 'a': want[1]} in r['verses'], f"'{q}' finds {want[0]}:{want[1]} though the Mushaf spells it differently ({r.get('count')} verses)")
        r = await pg.evaluate("JundQuran.search('yasin')"); check(36 in r['surahs'], "surah names in Latin letters ('yasin')")
        r = await pg.evaluate("JundQuran.search('الكهف')"); check(r['surahs'][:1] == [18], "surah names in Arabic")
        await pg.fill('#q-q', 'العرش العظيم'); await pg.wait_for_timeout(800)
        check(await pg.locator('#q-found .q-hit').count() >= 2, "typing shows the verses found")
        await pg.fill('#q-q', ''); await pg.wait_for_timeout(400)

        # reading
        await pg.evaluate("JundQuran.read(2, 255)"); await pg.wait_for_timeout(1200)
        check(await pg.locator('#q-body [data-a="255"]').count() == 1 and await pg.locator('#q-body [data-a]').count() == 286, "al-Baqarah opens with all 286 verses")
        check(await pg.evaluate("document.body.classList.contains('q-reading') && getComputedStyle(document.querySelector('.tabbar')).display") == 'none', "the menus step aside while reading")
        check(await pg.locator('#q-body .qp-foot').count() >= 40, "the verses are set page by page, as in the printed Mushaf")
        where = await pg.inner_text('#q-where'); check('الجزء ٣' in where and 'صفحة ٤٢' in where, f"the top shows the juz and page ({where})")
        await pg.click('#q-body [data-a="255"]'); await pg.wait_for_timeout(300)
        check(await pg.locator('dialog.q-sheet').count() == 1, "tapping a verse opens what you can do with it")
        await pg.click('dialog.q-sheet [data-do=rib]'); await pg.wait_for_timeout(300)
        await pg.click('dialog.q-sheet [data-r=green]'); await pg.wait_for_timeout(500)
        rb = await pg.evaluate("JSON.parse(localStorage.getItem('jn_quranRibbons')).find(r => r.id === 'green')")
        check(rb and rb['s'] == 2 and rb['a'] == 255 and rb['t'] > 0, "a bookmark marks where you stopped (the green one, at 2:255)")
        check(await pg.locator('#q-body [data-a="255"] .q-rib-on').count() == 1, "…and shows as a ribbon on the page")
        # the bookmark button on top puts a bookmark where you are
        await pg.click('#q-ribbtn'); await pg.wait_for_timeout(300)
        await pg.click('dialog.q-sheet [data-r=blue]'); await pg.wait_for_timeout(400)
        check(await pg.evaluate("JSON.parse(localStorage.getItem('jn_quranRibbons')).find(r => r.id === 'blue').s") == 2, "the bookmark button on top marks the place being read")
        # a verse into My notes
        await pg.click('#q-body [data-a="255"]'); await pg.wait_for_timeout(300)
        await pg.click('dialog.q-sheet [data-do=notes]'); await pg.wait_for_timeout(1200)
        kn = await pg.evaluate("JundKeep.all().then(a => a.filter(n => (n.title || '').includes('٢٥٥')).map(n => n.text))")
        check(len(kn) == 1 and kn[0].startswith('﴿') and 'البقرة: ٢٥٥' in kn[0], "a verse goes into My notes with where it is from")
        await pg.click('#q-body [data-a="255"]'); await pg.wait_for_timeout(300)
        await pg.click('dialog.q-sheet [data-h=green]'); await pg.wait_for_timeout(500)
        check(await pg.evaluate("document.querySelector('#q-body [data-a=\"255\"]').classList.contains('h-green')"), "colour a verse")
        await pg.click('#q-body [data-a="255"]'); await pg.wait_for_timeout(300)
        await pg.click('dialog.q-sheet [data-do=note]'); await pg.fill('#q-note', 'أعظم آية في كتاب الله'); await pg.click('#q-note-ok'); await pg.wait_for_timeout(500)
        check(await pg.evaluate("JSON.parse(localStorage.getItem('jn_quranMarks'))['2:255'].n") == 'أعظم آية في كتاب الله', "a note on a verse")
        await pg.click('#q-body [data-a="255"]'); await pg.wait_for_timeout(300)
        await pg.click('dialog.q-sheet [data-do=tafsir]'); await pg.wait_for_function("!/جارٍ الفتح/.test(document.querySelector('#q-more').innerText)", timeout=15000)
        t = await pg.inner_text('#q-more'); check('القائم على كل شيء' in t and 'التفسير الميسّر' in t, "tafsir al-Muyassar for the verse")
        await pg.click('dialog.q-sheet [data-do=tr]'); await pg.wait_for_timeout(900)
        t = await pg.inner_text('#q-tr-t'); check('Allah - there is no deity except Him' in t, f"the meaning in English ({t[:50]})")
        await pg.select_option('#q-tr-l', 'ur'); await pg.wait_for_timeout(900)
        t = await pg.inner_text('#q-tr-t'); check('اللہ' in t, "…or in Urdu (19 languages)")
        await pg.evaluate("document.querySelector('dialog.q-sheet').close()"); await pg.wait_for_timeout(200)

        # three ways to read, switched on top while reading; the place is kept
        await pg.evaluate("scrollTo(0, 0); document.querySelector('#q-body [data-a=\"200\"]').scrollIntoView({block: 'start'}); scrollBy(0, -140)"); await pg.wait_for_timeout(400)
        await pg.click('.q-bar [data-mode=tr]'); await pg.wait_for_timeout(1500)
        check(await pg.locator('#q-body .qv-tr').count() == 286, "Translation: each verse shows its meaning")
        top = await pg.evaluate("(() => { const t = document.querySelector('.q-bar').getBoundingClientRect().bottom + 8; return +[...document.querySelectorAll('#q-body [data-a]')].find(x => x.getBoundingClientRect().bottom > t).dataset.a })()")
        check(195 <= top <= 202, f"switching keeps your place (verse {top})")
        await pg.click('.q-bar [data-mode=tafsir]'); await pg.wait_for_timeout(1800)
        check(await pg.locator('#q-body .qv-tf').count() == 286 and await pg.locator('#q-body .qv-tr').count() == 0, "Tafsir: al-Muyassar replaces the translation under each verse")
        await pg.click('.q-bar [data-mode=tr]'); await pg.wait_for_timeout(1200)
        await pg.click('#q-lang'); await pg.wait_for_timeout(300)
        await pg.click('dialog.q-sheet [data-c=ur]'); await pg.wait_for_timeout(1200)
        check('اللہ' in await pg.inner_text('#q-body [data-a="255"] .qv-tr'), "the translation language is changed from the chip on top")
        await pg.click('#q-lang'); await pg.click('dialog.q-sheet [data-c=en]'); await pg.wait_for_timeout(1200)
        await pg.click('#q-set'); await pg.wait_for_timeout(200)
        s0 = await pg.evaluate("getComputedStyle(document.querySelector('.qv-ar')).fontSize")
        await pg.click('[data-sz="1"]'); await pg.click('[data-sz="1"]'); await pg.wait_for_timeout(200)
        s1 = await pg.evaluate("getComputedStyle(document.querySelector('.qv-ar')).fontSize")
        check(float(s1[:-2]) > float(s0[:-2]), f"A+ makes the Mushaf bigger ({s0} → {s1})")
        # a drop-down opens in Mustatar's own look, not the phone's grey list
        await pg.click('#q-set-tr'); await pg.wait_for_timeout(300)
        check(await pg.locator('dialog.pk[open] .pk-o').count() == 20, "lists open in our own sheet")
        await pg.click('dialog.pk .pk-o:has-text("Français")'); await pg.wait_for_timeout(1200)
        check(await pg.evaluate("JSON.parse(localStorage.getItem('jn_quranSet')).tr") == 'fr', "…and choosing in it works")
        await pg.evaluate("document.querySelector('dialog.q-sheet')?.close()"); await pg.wait_for_timeout(200)
        await pg.click('.q-bar [data-mode=mushaf]'); await pg.wait_for_timeout(900)

        # listening, verse by verse
        await pg.evaluate("JundQuran.read(112)"); await pg.wait_for_timeout(800)
        await pg.click('#q-listen'); await pg.wait_for_timeout(300)
        await pg.click('#q-ls-go'); await pg.wait_for_timeout(2500)
        check(any(u.endswith('/Alafasy_128kbps/001001.mp3') for u in played), "listening starts with the basmala")
        check(any(u.endswith('/Alafasy_128kbps/112001.mp3') for u in played) and any(u.endswith('/112002.mp3') for u in played), f"then goes on verse by verse ({[u[-10:] for u in played][:5]})")
        check(await pg.locator('.q-player').count() == 1, "a small player stays at the bottom")
        await pg.click('.q-player [data-p=stop]'); await pg.wait_for_timeout(200)
        check(await pg.locator('.q-player').count() == 0, "and stops")
        # repeat: verses 1–2, each twice, the passage twice, then stop
        await pg.evaluate("JundQuran.player.stop(); JundQuran.read(112)"); await pg.wait_for_timeout(900)
        await pg.evaluate("(() => { const p = JundQuran.player, o = p.play; window.__seq = []; p.play = function () { __seq.push(this.basmala ? 'b' : this.s + ':' + this.a); return o.call(this); }; })()")
        await pg.click('#q-listen'); await pg.wait_for_timeout(200)
        await pg.click('[data-t="-1"]'); await pg.click('[data-t="-1"]'); await pg.click('[data-rep="2"]'); await pg.click('[data-rr="2"]')
        await pg.click('#q-ls-go'); await pg.wait_for_timeout(7000)
        seq = await pg.evaluate("__seq")
        check(seq[:9] == ['b', '112:1', '112:1', '112:2', '112:2', 'b', '112:1', '112:1', '112:2'], f"repeat each verse and the whole passage ({seq})")
        await pg.wait_for_timeout(2000)
        check(await pg.locator('.q-player').count() == 0, f"…then it stops at the end of the passage")

        # last read, saved list, back
        await pg.evaluate("JundQuran.read(18, 10)"); await pg.wait_for_timeout(1800)
        last = await pg.evaluate("JSON.parse(localStorage.getItem('jn_quranLast'))")
        check(last and last['s'] == 18 and abs(last['a'] - 10) <= 3, f"where you stopped is kept ({last})")
        check(await pg.evaluate("JundHardBack()") == 'done' and await pg.evaluate("!document.body.classList.contains('q-reading') && !!document.querySelector('#q-list')"), "back returns from reading to the list")
        check('الكهف' in await pg.inner_text('#q-cont'), "Continue reading opens where you stopped")
        await pg.click('[data-tab=saved]'); await pg.wait_for_timeout(200)
        sv = await pg.inner_text('#q-list')
        check('أين توقّفت' in sv and 'الأخضر' in sv and 'البقرة: ٢٥٥' in sv and 'الصفحة ٤٢' in sv, "Bookmarks show each ribbon with its place, page and time")
        check('سجلّ القراءة' in sv and 'الكهف' in sv, "…the reading history")
        check('أعظم آية' in sv, "…and the notes on verses")
        # rename a bookmark
        await pg.click('[data-rib=green]'); await pg.wait_for_timeout(300)
        await pg.click('dialog.q-sheet [data-e=name]'); await pg.wait_for_timeout(300)
        await pg.fill('dialog.pk-ask .pk-in', 'ورد الليل'); await pg.click('dialog.pk-ask [data-v="1"]'); await pg.wait_for_timeout(400)
        check('ورد الليل' in await pg.inner_text('#q-list'), "a bookmark can be renamed")

        # the page is toned like a printed Mushaf; sharing in our own look
        await pg.evaluate("JundQuran.read(2, 178)"); await pg.wait_for_timeout(1200)
        bg = await pg.evaluate("[document.body.dataset.qtone || '', getComputedStyle(document.body).backgroundColor, getComputedStyle(document.querySelector('.tabbar') ? document.body : document.body).color]")
        check(bg[0] == '' and bg[1] in ('rgb(245, 244, 239)', 'rgb(13, 18, 34)'), f"the reading page keeps Mustatar's own colours ({bg})")
        check(await pg.evaluate("[...document.querySelectorAll('#q-set-tr option, #q-tr-l option')].every(o => !o.textContent.includes('—'))"), "lists show languages, not translators' names")
        await pg.click('#q-body [data-a="178"]'); await pg.wait_for_timeout(300)
        await pg.click('dialog.q-sheet [data-do=share]'); await pg.wait_for_timeout(2500)
        size = await pg.evaluate("(() => { const c = document.querySelector('#q-prev canvas'); return c ? [c.width, c.height] : null })()")
        check(size and size[0] == 1080 and size[1] > 700, f"sharing draws a picture in Mustatar's look ({size})")
        await pg.click('[data-style=pattern]'); await pg.wait_for_timeout(1500)
        check(await pg.locator('#q-prev canvas').count() == 1, "…in another look too")
        await pg.evaluate("document.querySelector('dialog.q-sheet').close()")
        r = await pg.evaluate("fetch('data/q/tr-ur-la.json').then(r => r.json()).then(t => [t[0][0], t[1].length, t[1][254].slice(0, 30)])")
        check(r[1] == 286 and r[0].startswith('Shuru karta hun') and r[2].startswith('Allah Taalaa hi mabood'), f"Roman Urdu is there, verse by verse ({r})")

        # a verse to Studio
        await pg.evaluate("JundQuran.read(94, 5)"); await pg.wait_for_timeout(900)
        await pg.click('#q-body [data-a="5"]'); await pg.wait_for_timeout(300)
        await pg.click('dialog.q-sheet [data-do=studio]'); await pg.wait_for_timeout(1500)
        check(await pg.evaluate("!document.querySelector('#screen-studio').hidden"), "a verse goes to Studio")
        st = await pg.inner_text('#st-status'); check('الآية جاهزة' in st, f"…ready as a picture to share ({st})")

        # the Qibla from where you are (Aziziyah, Makkah): not the city centre
        await pg.evaluate("localStorage.setItem('jn_prayerPlace', JSON.stringify({ key: 'makkah', name: 'مكة', lat: 21.4225, lon: 39.8262 })); JundQibla.open()")
        await pg.wait_for_timeout(1200)
        big = await pg.inner_text('#qb-big'); check(big.strip() == '٢٨٧°', f"in Makkah it uses your exact spot, not the Kaaba-centred city (Aziziyah → 287°, got {big})")
        decl = await pg.evaluate("JundQibla.declination(21.405, 39.888)")
        check(3 < decl < 4.2, f"magnetic north is turned to true north for Makkah ({decl:.2f}°)")
        alpha = (360 - (286.92 - decl)) % 360
        for _ in range(8):
            await pg.evaluate("a => dispatchEvent(new DeviceOrientationEvent('deviceorientationabsolute', { alpha: a, beta: 0, gamma: 0, absolute: true }))", alpha); await pg.wait_for_timeout(40)
        check(await pg.evaluate("document.querySelector('#qb-dial').classList.contains('on')"), "facing the Qibla lights the dial")
        st = await pg.inner_text('#qb-state'); check('متجه إلى القبلة' in st, f"…and says so ({st})")
        for _ in range(30):
            await pg.evaluate("a => dispatchEvent(new DeviceOrientationEvent('deviceorientationabsolute', { alpha: a, beta: 0, gamma: 0, absolute: true }))", (alpha + 40) % 360); await pg.wait_for_timeout(15)
        st = await pg.inner_text('#qb-state'); check('استدر يمينًا' in st, f"turned away, it says which way to turn ({st})")
        check(not errs, f"no page errors {errs[:2]}")
        await b.close()
asyncio.run(main())
raise SystemExit(1 if fails else 0)
