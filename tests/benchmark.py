"""only on this branch: the live app after publishing 121"""
import re, subprocess, urllib.request, asyncio
live = "https://mustatar.dawajund.workers.dev/"
def get(p):
    r = urllib.request.urlopen(urllib.request.Request(live + p, headers={"User-Agent": "Mozilla/5.0 (check)"}), timeout=60); return r.read().decode()
v = re.search(r"jn-app-v\d+", get("sw.js")).group(0); print("PASS" if v == "jn-app-v179" else "FAIL", "live version", v, flush=True)
n = get("note.html"); print("PASS" if "[hidden] { display: none !important; }" in n else "FAIL", "the shared note page is the new one", flush=True)
s = open("tests/direction_test.py", encoding="utf-8").read(); a = "(?!localhost|127\\.0\\.0\\.1)"; assert a in s
open("/tmp/direction_live.py", "w", encoding="utf-8").write(s.replace(a, "(?!localhost|mustatar\\.dawajund\\.workers\\.dev)"))
for name, cmd in (("direction", f"python3 /tmp/direction_live.py {live}"), ("opening", f"python3 tests/opening_test.py {live}"), ("live_check", "python3 tests/live_check.py")):
    r = subprocess.run(cmd, shell=True, capture_output=True, text=True, timeout=900); print("---", name, "rc", r.returncode, flush=True); print((r.stdout + r.stderr[-1500:])[-9000:], flush=True)
