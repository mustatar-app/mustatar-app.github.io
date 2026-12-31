import asyncio, sys
sys.path.insert(0, "tests"); sys.argv = ["x"]
import ai_exam as X
from playwright.async_api import async_playwright
async def main():
    base = X.serve(); print("== HE: photos")
    async with async_playwright() as p:
        b = await p.chromium.launch(); c = await b.new_context(service_workers="block"); g = await c.new_page()
        g.on("console", lambda m: print("LOG", m.text[:300])); g.on("requestfailed", lambda r: print("FAILED", r.url[:120], r.failure) if "wiki" in r.url else None)
        await g.goto(base)
        for n in ["Elephant Rock AlUla", "Jabal AlFil", "Jabal al-Lawz", "Wadi Disah", "Wadi AlDisah", "Shubra Palace", "Shada Palace Abha", "Habala Village", "Rijal Almaa", "Hegra", "Asir National Park", "جبل اللوز", "جبل الفيل", "وادي الديسة", "Wadi Tayyib al-Ism", "Haql", "Abha Dam", "Harrat Khaybar"]:
            r = await g.evaluate("""async n => { try { const q = new URLSearchParams({ action: 'query', format: 'json', origin: '*', generator: 'search', gsrnamespace: 6, gsrlimit: 10, gsrsearch: n, prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: 960, iiextmetadatafilter: 'Artist|LicenseShortName' }); const r = await fetch('https://commons.wikimedia.org/w/api.php?' + q), t = await r.text(); let j; try { j = JSON.parse(t); } catch { return [r.status, t.slice(0, 300)]; } const l = Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index); let im = ''; if (l[0]) try { const x = await fetch(l[0].imageinfo[0].thumburl); im = x.status + ' ' + (await x.blob()).size; } catch (e) { im = String(e) + ' ' + l[0].imageinfo[0].thumburl; } return [r.status, im, j.error || '', l.map(x => x.title.slice(5, 75) + ' ' + x.imageinfo[0].width + 'x' + x.imageinfo[0].height + ' ' + (x.imageinfo[0].extmetadata?.LicenseShortName?.value || ''))]; } catch (e) { return String(e); } }""", n)
            print(n, "=>", r, flush=True); await asyncio.sleep(1)
        await b.close()
asyncio.run(main())
