"""only on this branch: the older Studio test on the live app (only the AI server is pretended)"""
import subprocess
live = "https://mustatar.dawajund.workers.dev/"
s = open("tests/studio_test.py", encoding="utf-8").read(); a = '"**/*workers.dev/**"'; assert s.count(a) == 1
open("/tmp/studio_live.py", "w", encoding="utf-8").write(s.replace(a, '"**/jund-notes-ai.*/**"'))
r = subprocess.run(f"python3 /tmp/studio_live.py {live}", shell=True, capture_output=True, text=True, timeout=900); print("--- studio rc", r.returncode); print((r.stdout + r.stderr[-1500:])[-9000:], flush=True)
