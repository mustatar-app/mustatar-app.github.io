import asyncio, sys, re
sys.path.insert(0, "tests"); sys.argv = ["x"]
import ai_exam as X
from playwright.async_api import async_playwright
async def main():
    base = X.serve(); print("== HE: photos")
    async with async_playwright() as p:
        b = await p.chromium.launch(); c = await b.new_context(service_workers="block"); g = await c.new_page()
        g.on("console", lambda m: print(m.text[:420]) if "PHOTO" in m.text or "photo" in m.text else None)
        await g.goto(base); await g.wait_for_timeout(1500); await g.evaluate("JundLater.ready")
        for lang, town, l in [("en", "Taif", ["Shubra Palace", "Al Rudaf Park", "Al Wahbah crater"]), ("en", "Abha", ["Shada Palace", "Rijal Almaa", "Abha Dam", "Habala Village", "Asir National Park"]), ("ar", "العُلا", ["جبل الفيل (Elephant Rock)", "مدائن صالح (الحِجر)"]), ("ar", "تبوك", ["جبل اللوز", "وادي الديسة"])]:
            h = '<div class="md"><h4 class="md-h">%s</h4><div class="md-tw"><table><thead><tr><th>%s</th><th>Price</th></tr></thead><tbody>%s</tbody></table></div><p>SAR 20 <a href="https://example.org/">x</a></p></div>' % (town, "Place" if lang == "en" else "المكان", "".join(f"<tr><td>{x}</td><td>20</td></tr>" for x in l))
            r = await g.evaluate("async ([h, lang]) => { const t = Date.now(), f = await JundPdf.make({ title: 'Guide', lang, html: h }); return [Date.now() - t, Object.entries(f.photos).map(([k, v]) => k + ' ' + decodeURIComponent(v.u).split('/').at(-1).slice(0, 70) + ' ' + v.by)]; }", [h, lang]); print("GOT", town, r, flush=True)
            d = await g.evaluate("""async ([h, lang]) => { const f = await JundPdf.make({ title: 'Guide', lang, html: h }), n = f.pages.length, c = document.createElement('canvas'); c.width = n * 300; c.height = 534; const g = c.getContext('2d'); for (let i = 0; i < n; i++) g.drawImage(await createImageBitmap(f.pages[i]), i * 300, 0, 294, 528); return c.toDataURL('image/jpeg', .75).split(',')[1]; }""", [h, lang]); [print("PIC" + str(len(l)) + lang + d[i:i + 900]) for i in range(0, len(d), 900)]
        await b.close()
asyncio.run(main())
