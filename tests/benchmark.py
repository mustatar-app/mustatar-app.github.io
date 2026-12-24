"""only on this branch: the live app measured like Google measures it (Lighthouse, a mid-range phone on slow 4G), and the live server"""
import json, os, subprocess, time, urllib.request, statistics as st, concurrent.futures as cf, re
APP = {"cloudflare": "https://mustatar.dawajund.workers.dev/", "github": "https://mustatar-app.github.io/"}
def sh(c): return subprocess.run(c, shell=True, capture_output=True, text=True)
print(sh("npm i -g lighthouse@latest 2>&1 | tail -1; google-chrome --version").stdout, flush=True)
def lh(name, url, extra=""):
    rows = []
    for i in range(3):
        r = sh(f"lighthouse '{url}' --quiet --chrome-flags='--headless=new --no-sandbox' --output=json --output-path=/tmp/lh.json {extra}")
        try: d = json.load(open("/tmp/lh.json"))
        except Exception as e: print("lighthouse failed", r.stderr[-400:], flush=True); continue
        a = d["audits"]; rows.append(d)
        print(f"LH | {name} | run {i+1} | " + " ".join(f"{k}={round((c.get('score') or 0)*100)}" for k, c in d["categories"].items()) + " | " + " ".join(f"{k}={a[v].get('displayValue')}" for k, v in dict(FCP="first-contentful-paint", LCP="largest-contentful-paint", TBT="total-blocking-time", CLS="cumulative-layout-shift", SI="speed-index", TTFB="server-response-time").items()), flush=True)
    if rows:
        d = rows[-1]; a = d["audits"]
        for k, x in a.items():
            if x.get("score") is not None and x["score"] < 0.9 and x.get("scoreDisplayMode") not in ("notApplicable", "manual", "informative"):
                items = (x.get("details") or {}).get("items") or []
                print(f"  LOW {k}: {x.get('displayValue') or ''} {x['title'][:90]} :: " + "; ".join(json.dumps(i, ensure_ascii=False)[:230] for i in items[:4]), flush=True)
        print("  weight:", a.get("total-byte-weight", {}).get("displayValue"), "| requests:", len((a.get("network-requests", {}).get("details") or {}).get("items") or []), "| main thread:", a.get("mainthread-work-breakdown", {}).get("displayValue"), "| DOM:", a.get("dom-size-insight", a.get("dom-size", {})).get("displayValue"), flush=True)
        for i in ((a.get("network-requests", {}).get("details") or {}).get("items") or []):
            if (i.get("transferSize") or 0) > 60000: print("   big:", i["url"][-70:], round(i["transferSize"]/1024), "KB", i.get("mimeType"), round(i.get("networkRequestTime", 0)), round(i.get("networkEndTime", 0)), flush=True)
lh("cloudflare, phone", APP["cloudflare"]); lh("github, phone", APP["github"]); lh("cloudflare, computer", APP["cloudflare"], "--preset=desktop")
API = json.load(urllib.request.urlopen(APP["cloudflare"] + "server.json")).get("url") or json.load(urllib.request.urlopen(APP["cloudflare"] + "server.json"))
print("server.json", API if isinstance(API, str) else list(API), flush=True)
base = (API if isinstance(API, str) else API.get("base") or API.get("server") or "").rstrip("/")
def get(u, n=1):
    t = time.time(); q = urllib.request.Request(u, headers={"origin": APP["cloudflare"].rstrip("/"), "accept-encoding": "br, gzip"})
    try:
        with urllib.request.urlopen(q, timeout=30) as r: b = r.read(); return (time.time() - t) * 1000, r.status, len(b), dict(r.headers)
    except urllib.error.HTTPError as e: return (time.time() - t) * 1000, e.code, 0, dict(e.headers)
for u in [APP["cloudflare"], APP["cloudflare"] + "app.js", APP["cloudflare"] + "vendor/fonts/inter.woff2", APP["github"] + "app.js", base + "/"]:
    a = [get(u) for _ in range(5)]; h = {k.lower(): v for k, v in a[-1][3].items()}
    print(f"GET | {u[-60:]} | median {st.median(x[0] for x in a):.0f} ms | {a[-1][1]} | {a[-1][2]/1024:.0f} KB | cache-control={h.get('cache-control')} | enc={h.get('content-encoding')} | csp={'content-security-policy' in h} hsts={'strict-transport-security' in h} nosniff={h.get('x-content-type-options')} ref={h.get('referrer-policy')} frame={h.get('x-frame-options')}", flush=True)
for n in (20, 60):
    with cf.ThreadPoolExecutor(n) as ex: t0 = time.time(); a = list(ex.map(get, [base + "/"] * (n * 4))); dt = time.time() - t0
    ms = sorted(x[0] for x in a); print(f"LOAD | {n} at once, {len(a)} calls | {len(a)/dt:.0f} a second | median {st.median(ms):.0f} ms | slowest 5% {ms[int(len(ms)*.95)]:.0f} ms | errors {sum(x[1] != 200 for x in a)}", flush=True)
