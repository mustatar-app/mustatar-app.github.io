"""only on this branch: the live app after publishing 122"""
import re, subprocess, urllib.request
live = "https://mustatar.dawajund.workers.dev/"
r = urllib.request.urlopen(urllib.request.Request(live + "sw.js", headers={"User-Agent": "Mozilla/5.0 (check)"}), timeout=60).read().decode()
v = re.search(r"jn-app-v\d+", r).group(0); print("PASS" if v == "jn-app-v180" else "FAIL", "live version", v, flush=True)
for f in ("studio_page_test", "direction_test"):
    s = open(f"tests/{f}.py", encoding="utf-8").read(); a = "(?!localhost|127\\.0\\.0\\.1)"; assert a in s
    open(f"/tmp/{f}.py", "w", encoding="utf-8").write(s.replace(a, "(?!localhost|mustatar\\.dawajund\\.workers\\.dev)"))
for name, cmd in (("studio page", f"python3 /tmp/studio_page_test.py {live}"), ("studio", f"python3 tests/studio_test.py {live}"), ("direction", f"python3 /tmp/direction_test.py {live}"), ("live_check", "python3 tests/live_check.py")):
    r = subprocess.run(cmd, shell=True, capture_output=True, text=True, timeout=900); print("---", name, "rc", r.returncode, flush=True); print((r.stdout + r.stderr[-1500:])[-9000:], flush=True)
