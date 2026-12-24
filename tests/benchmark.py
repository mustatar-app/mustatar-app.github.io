"""only on this branch: how long the live server needs for a short public YouTube video, and which model answers"""
import json, time, urllib.request, urllib.error
base = "https://jund-notes-ai.dawajund.workers.dev"; UA = {"user-agent": "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36"}
def yt(v, start=0):
    q = urllib.request.Request(base + "/youtube", data=json.dumps({"url": "https://www.youtube.com/watch?v=" + v, "start": start, "end": start + 900}).encode(), headers={"origin": "https://mustatar.dawajund.workers.dev", "content-type": "application/json", **UA}); t = time.time()
    try:
        with urllib.request.urlopen(q, timeout=280) as r:
            head = time.time() - t; b = r.read().decode("utf-8", "ignore"); return f"{r.status} head {head:.1f}s all {time.time()-t:.1f}s model={r.headers.get('x-model')} tried={r.headers.get('x-tried')} {b[:160]!r}"
    except urllib.error.HTTPError as e: return f"HTTP {e.code} {time.time()-t:.1f}s {e.read()[:300]!r}"
    except Exception as e: return f"{type(e).__name__} {time.time()-t:.1f}s"
for v in ("jNQXAC9IVRw", "jNQXAC9IVRw", "jNQXAC9IVRw"): print("YT |", v, "|", yt(v), flush=True); time.sleep(3)
