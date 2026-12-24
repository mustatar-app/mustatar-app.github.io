"""only on this branch: the live app measured like Google measures it (Lighthouse, a mid-range phone on slow 4G), and the live server"""
import json, os, subprocess, time, urllib.request, statistics as st, concurrent.futures as cf, re
APP = {"cloudflare": "https://mustatar.dawajund.workers.dev/", "github": "https://mustatar-app.github.io/"}
def sh(c): return subprocess.run(c, shell=True, capture_output=True, text=True)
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

import sys, asyncio, urllib.error
UA = {"user-agent": "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36"}
base = "https://jund-notes-ai.dawajund.workers.dev"; live = APP["cloudflare"]
def call(path, body=None, timeout=60, root=base):
    q = urllib.request.Request(root + path, data=json.dumps(body).encode() if body is not None else None, headers={"origin": live.rstrip("/"), "content-type": "application/json", **UA})
    try:
        with urllib.request.urlopen(q, timeout=timeout) as r: return r.status, r.read().decode("utf-8", "ignore"), {k.lower(): v for k, v in r.headers.items()}
    except urllib.error.HTTPError as e: return e.code, e.read().decode("utf-8", "ignore"), {k.lower(): v for k, v in e.headers.items()}
def ok(c, t, more=""): print(("PASS " if c else "FAIL ") + t + (" | " + str(more)[:400] if more != "" else ""), flush=True)
c, b, h = call("sw.js", root=live); v = re.search(r"jn-app-v\d+", b); ok(v and v.group(0) == "jn-app-v176", "the live app is the new version", v and v.group(0))
c, b, h = call("", root=live); ok("Content-Security-Policy" in b, "the page's rule of what may run is there"); ok(h.get("x-frame-options") == "DENY" and h.get("x-content-type-options") == "nosniff", "the safety headers are there", {k: h.get(k) for k in ("x-frame-options", "x-content-type-options", "strict-transport-security", "referrer-policy")})
c, b, h = call("vendor/fonts/inter.woff2", root=live); ok("immutable" in h.get("cache-control", ""), "letters are kept on the phone", h.get("cache-control"))
for p in ("privacy.html", "privacy"):
    c, b, h = call(p, root=live)
    if c == 200: break
ok(all(w in b for w in ("Claude", "Groq", "Cloudflare", "Google", "one-minute pieces", "24 December 2026")), "the privacy page names all four AI services and the two new lines", c)
c, b, h = call("/"); j = json.loads(b); ok(j.get("version") == 19 and j.get("ytjobs") is True and j.get("noyt") is False, "the server is the new version and hears videos", b[:300])
c, b, h = call("/jobs", {"yt": "https://youtu.be/jNQXAC9IVRw"}); ok(c == 401, "a server job without an account is refused", (c, b[:100]))
# reminders in their new place: a made-up phone, a reminder far ahead, then forgotten (nothing is sent to anybody)
pid = os.urandom(16).hex(); at = int((time.time() + 86400) * 1000)
c, b, h = call("/push/sync", {"id": pid, "sub": {"endpoint": "https://fcm.googleapis.com/fcm/send/live-check-" + pid, "keys": {}}, "reminders": [{"at": at, "title": "live check", "body": "", "tag": "lc"}]}); ok(c == 200 and json.loads(b).get("count") == 1, "reminders: the phone's own store works on the live server", (c, b[:200]))
c, b, h = call("/push/due?id=" + pid); ok(c == 200 and json.loads(b).get("due") == [], "reminders: nothing is due early", (c, b[:120]))
c, b, h = call("/push/forget", {"id": pid}); c2, b2, _ = call("/push/test", {"id": pid}); ok(c == 200 and c2 == 404, "reminders: the test phone is forgotten again", (c, c2))
c, b, h = call("/push/key"); ok(c == 200 and len(json.loads(b).get("key", "")) > 80, "reminders: the signing key is kept")
# the real Google service, on the first video ever put on YouTube (19 seconds, public)
t = time.time(); c, b, h = call("/youtube", {"url": "https://www.youtube.com/watch?v=jNQXAC9IVRw", "start": 0, "end": 900}, timeout=200); ok(c == 200 and re.search("elephant", b, re.I), f"a real YouTube link is heard ({time.time() - t:.0f} s)", (c, h.get("x-model"), b[:500]))
r = sh(f"python3 tests/opening_test.py {live}"); print("--- opening_test on the live app"); print(r.stdout[-3800:], r.stderr[-600:], flush=True)
r = sh("python3 tests/live_check.py"); print("--- live_check"); print(r.stdout[-4500:], r.stderr[-600:], flush=True)
print(sh("npm i -g lighthouse 2>&1 | tail -1").stdout)
lh("cloudflare", live)
