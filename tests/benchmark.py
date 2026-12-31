import asyncio, sys
sys.path.insert(0, "tests"); sys.argv = ["x"]
import ai_exam as X
from playwright.async_api import async_playwright
async def main():
    base = X.serve(); print("== HE: photos")
    async with async_playwright() as p:
        b = await p.chromium.launch(); c = await b.new_context(service_workers="block"); g = await c.new_page()
        g.on("response", lambda r: print("RES", r.status, r.url[:260]) if "wikimedia" in r.url else None)
        g.on("console", lambda m: print("LOG", m.text[:1500]))
        await g.goto(base); await g.wait_for_timeout(1500); await g.evaluate("JundLater.ready")
        h = '<div class="md"><h4 class="md-h">Taif</h4><div class="md-tw"><table><thead><tr><th>Place</th><th>Price</th></tr></thead><tbody><tr><td>Shubra Palace</td><td>20</td></tr></tbody></table></div><p>SAR 20 <a href="https://example.org/">x</a></p></div>'
        print(await g.evaluate("async h => { const o = window.fetch; window.fetch = async (...a) => { const r = await o(...a); if (String(a[0]).includes('commons')) { const j = await r.clone().json(); console.log('J', Object.values(j.query?.pages || {}).map(x => x.imageinfo?.[0]?.thumburl).join(' '), JSON.stringify(j).slice(0, 100)); } return r; }; const f = await JundPdf.make({ title: 'G', lang: 'en', html: h }); return JSON.stringify(f.photos); }", h))
        await b.close()
asyncio.run(main())
