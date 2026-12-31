# The assistant as a doer: web research with sources, "keep looking" follow-ups that come back with news,
# a cut-off answer retried quietly, the "no speech" sentence never typed into a message;
# Adhkar (Hisn al-Muslim) with counters and Today card; Today arranged his way.
import asyncio, sys, json
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/'
fails = []
def check(ok, w): print(("PASS " if ok else "FAIL ") + w); (None if ok else fails.append(w))
TIMES = "JundFeatures.timesFor = () => ({ Fajr: '05:10', Dhuhr: '12:10', Asr: '15:20', Maghrib: '17:45', Isha: '19:15' }); 1"
# the phone's clock starts at 9 in the morning, whatever the hour of this machine (a run at 23:59 used to fail)
NINE = "(()=>{const R=Date,b=new R();const off=+(sessionStorage.off??=new R(b.getFullYear(),b.getMonth(),b.getDate(),9,0).getTime()-R.now());window.Date=class extends R{constructor(...a){a.length?super(...a):super(R.now()+off)}static now(){return R.now()+off}}})()"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"])
        c = await b.new_context(service_workers="block", permissions=["microphone"], viewport={"width": 412, "height": 900})
        await c.add_init_script(NINE)
        await c.add_init_script("if (!sessionStorage.x) { sessionStorage.x = 1; localStorage.clear(); localStorage.setItem('jn_uiLang', JSON.stringify('ar')); localStorage.setItem('jn_welcomed','true'); localStorage.setItem('jn_opened','true'); localStorage.setItem('jn_homeV','3'); localStorage.setItem('jn_homeShow', JSON.stringify({adhkar:true})); localStorage.setItem('jn_adhkarView', JSON.stringify('list')); }")
        pg = await c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(BASE); await pg.wait_for_timeout(1500)
        # 1. a cut-off answer is retried once, quietly
        await pg.evaluate("""window.__n = 0; JN.callServer = async () => { window.__n++; return window.__n === 1 ? { stop: 'MAX_TOKENS', text: '{"reply":"نص مقطو' } : { stop: 'STOP', text: JSON.stringify({ reply: 'تم بعد المحاولة', actions: [] }) }; }; 1""")
        await pg.fill('#as-text', 'سؤال'); await pg.click('#as-send'); await pg.wait_for_timeout(900)
        last = await pg.evaluate("JSON.parse(localStorage.jn_assistantLog || '[]').filter(m => m.who !== 'me').pop()?.text || [...document.querySelectorAll('.msg.ai')].pop()?.innerText")
        check(await pg.evaluate("window.__n") == 2 and 'تم بعد المحاولة' in (last or ''), f"a cut-off answer is retried quietly ({last!r})")
        # 2. research on the web, then a follow-up that keeps looking
        await pg.evaluate("""window.__paths = []; JN.serverFetch = async (path, init) => { window.__paths.push(path);
            const J = o => new Response(JSON.stringify(o), { status: 200, headers: { 'content-type': 'application/json' } });
            if (path === '/research') return J({ text: 'أفضل خيار: لابتوب ٤٥٠٠ ريال من جرير', sources: [{ title: 'جرير', url: 'https://www.jarir.com/x' }] });
            if (path === '/watch/add') return J({ ok: true, watch: { id: 'W1', every: 8, until: Date.now() + 7 * 864e5 } });
            if (path.startsWith('/watch/list')) return J({ watches: [], found: window.__found || [] });
            throw new Error('unexpected ' + path); };
          JN.callServer = async () => ({ stop: 'STOP', text: JSON.stringify({ reply: 'أبحث لك الآن وأتابع الأسعار', actions: [{ do: 'research', q: 'لابتوب للدراسة بميزانية ٥٠٠٠ ريال في مكة' }, { do: 'watch', q: 'سعر لابتوب للدراسة أقل من ٤٥٠٠ ريال', what: 'سعر أقل', every: 8, days: 7 }] }) }); 1""")
        await pg.fill('#as-text', 'ابحث لي عن لابتوب وتابع لي الأسعار'); await pg.click('#as-send'); await pg.wait_for_timeout(1500)
        txt = await pg.evaluate("[...document.querySelectorAll('.msg.ai')].map(m => m.innerText).join('\\n')")
        check('جرير' in txt and await pg.locator('.msg.ai a[href="https://www.jarir.com/x"]').count() == 1, "web research shows its answer with sources")
        check('سأتابع هذا بنفسي' in txt and '/watch/add' in await pg.evaluate("window.__paths"), "a follow-up is set: it will keep checking by itself")
        # 3. news found while away comes into the chat
        await pg.evaluate("window.__found = [{ id: 'W1-2', q: 'سعر لابتوب', at: Date.now(), headline: 'نزل السعر', text: 'نزل السعر إلى ٤٢٩٩ ريال في أمازون', sources: [] }]; JundWatch.news(); 1"); await pg.wait_for_timeout(600)
        txt = await pg.evaluate("[...document.querySelectorAll('.msg.ai')].map(m => m.innerText).join('\\n')")
        check('٤٢٩٩' in txt, "news from a follow-up shows in the chat")
        # 4. the server's "no speech" sentence is never typed into a message
        await pg.evaluate("JundAttach.askFile = async () => ({ text: 'لم يُسمع كلام في هذا التسجيل. — No speech was heard in this recording.' }); JN.callServer = async (o) => { window.__said = o.user; return { stop: 'STOP', text: JSON.stringify({ reply: 'حسنًا', actions: [] }) }; }; 1")
        await pg.fill('#as-text', 'اختبار '); await pg.click('#as-mic'); await pg.wait_for_timeout(2200); await pg.click('.dict-send'); await pg.wait_for_timeout(1800)
        said = await pg.evaluate("window.__said || ''")
        check('No speech' not in said and 'لم يُسمع' not in said, "the 'no speech' sentence never lands in his message")
        # 5. Adhkar: counters from the book, Today card, search
        await pg.evaluate(TIMES)
        await pg.evaluate("JundAdhkar.open('morning')"); await pg.wait_for_timeout(800)
        cards = await pg.evaluate("[...document.querySelectorAll('#screen-adhkar .az-card')].map(c => [c.querySelector('.az-text').innerText.slice(0, 30), c.querySelector('.az-tap').innerText])")
        kursi = [x for x in cards if 'اللّهُ لاَ إِلَـهَ' in x[0] or 'أعوذ بالله من الشيطان' in x[0]]
        quls = [x for x in cards if 'قُلْ هُوَ اللَّهُ' in x[0] or 'بسم الله الرحمن الرحيم {قُلْ' in x[0]]
        allm = await pg.inner_text('#screen-adhkar .az-list')
        check(len(cards) == 33 and kursi and kursi[0][1] == '١' and quls and quls[0][1] == '٣' and 'آمَنَ الرَّسُولُ' not in allm and 'المصبحات' in allm and 'المكررات' in allm, f"morning wird: {len(cards)} in four groups with their counts (Ayat al-Kursi 1, Ikhlas 3)")
        check(await pg.evaluate("[...document.querySelectorAll('#screen-adhkar .az-tap.open')].map(b => b.innerText).join(',')") == '+,+,+', "open-count adhkar count up from +")
        await pg.evaluate("JundAdhkar.open('evening')"); await pg.wait_for_timeout(500)
        alle = await pg.inner_text('#screen-adhkar .az-list')
        check('آمَنَ الرَّسُولُ' in alle and 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ' in alle and 'الممسيات' in alle and 'عَدَدَ خَلْقِهِ' not in alle, "evening wird: the evening wording, and the last two verses of al-Baqarah")
        await pg.evaluate("JundAdhkar.open('morning')"); await pg.wait_for_timeout(500)
        btn = pg.locator('#screen-adhkar .az-card').nth(1).locator('.az-tap')
        n0 = await btn.inner_text(); await btn.click(); await pg.wait_for_timeout(150)
        check(await pg.locator('#screen-adhkar .az-card').nth(1).get_attribute('class') == 'az-card done' or (await btn.inner_text()) != n0, "tapping counts down, and a finished dhikr is marked")
        await pg.click('#az-back'); await pg.fill('#az-q', 'السفر'); await pg.wait_for_timeout(300)
        check('دعاء السفر' in await pg.inner_text('.az-all'), "search finds any section of Hisn al-Muslim (travel)")
        await pg.evaluate("JN.show('assistant'); JundAssistant.home && JundAssistant.home(); 1"); await pg.wait_for_timeout(500)
        check(await pg.evaluate("!document.querySelector('#az-today').hidden && document.querySelector('#az-today').innerText.includes('أذكار الصباح')"), "Today shows the morning adhkar card in the morning")
        # 6. Today his way: hide the quick buttons, move adhkar to the bottom
        await pg.evaluate("JundHomeEdit()"); await pg.wait_for_timeout(200)
        await pg.click('.he-dlg [data-hs="tiles"]'); await pg.wait_for_timeout(150)
        for _ in range(5):
            dn = pg.locator('.he-dlg .he-row[data-k="adhkar"] [data-dn]')
            if await dn.is_disabled(): break
            await dn.click(); await pg.wait_for_timeout(120)
        await pg.click('#he-ok'); await pg.wait_for_timeout(300)
        order = await pg.evaluate("[...document.querySelectorAll('#screen-assistant [data-home]')].map(e => e.dataset.home)")
        check(order[-1] == 'adhkar' and not await pg.evaluate("document.querySelector('#hm-tiles').hidden"), f"Today can be rearranged and parts turned on ({order})")
        check(not errs, f"no page errors {errs[:2]}")
        await b.close()
asyncio.run(main())
raise SystemExit(1 if fails else 0)
