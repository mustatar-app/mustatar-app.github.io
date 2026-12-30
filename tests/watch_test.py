"""The daily watch says it once, in plain words, and closes the message when all is well. With a pretend app, server and GitHub.
  python3 tests/watch_test.py"""
import json, os, subprocess, sys, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
HERE = os.path.dirname(os.path.abspath(__file__)); S = {"down": set(), "blips": 0, "issues": [], "notes": []}
class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def out(self, b, code=200, **h):
        self.send_response(code); [self.send_header(k.replace("_", "-"), v) for k, v in h.items()]; self.end_headers(); self.wfile.write(b if isinstance(b, bytes) else json.dumps(b).encode())
    def go(self):
        body = self.rfile.read(int(self.headers.get("content-length") or 0)); p = self.path
        if p.startswith("/repos/x/y/issues"):
            assert self.headers["authorization"] == "Bearer tok"
            if self.command == "GET": return self.out([i for i in S["issues"] if i["state"] == "open"])
            j = json.loads(body)
            if p.endswith("/comments"): S["notes"].append(j["body"]); return self.out({})
            if self.command == "PATCH": S["issues"][int(p.split("/")[-1]) - 1].update(j); return self.out({})
            S["issues"].append({"number": len(S["issues"]) + 1, "state": "open", **j}); return self.out({})
        what = {"/app/": "app", "/app/sw.js": "app", "/srv/": "server", "/srv/write": "assistant"}.get(p, "hearing")
        if S["blips"]: S["blips"] -= 1; return self.out({"error": "busy"}, 503)
        if what in S["down"]: return self.out({"error": "down"}, 500)
        if what == "app": return self.out(b"jn-app-v1 app.js")
        if what == "server": return self.out({"ok": True, "key": True})
        if what == "assistant": return self.out(b'data: {"choices":[{"delta":{"content":"Riy"}}]}\n\ndata: {"choices":[{"delta":{"content":"adh"}}]}\n\ndata: [DONE]\n', x_model="groq")
        self.out({"text": "Good morning."})
    do_GET = do_POST = do_PATCH = go
s = ThreadingHTTPServer(("127.0.0.1", 0), H); threading.Thread(target=s.serve_forever, daemon=True).start(); U = f"http://127.0.0.1:{s.server_port}"
open("/tmp/watch.mp3", "wb").write(b"x"); bad = []
def ok(c, n, m=""): print(("PASS " if c else "FAIL ") + n + ("" if c else f" — {m}")); (None if c else bad.append(n))
def run(): return subprocess.run([sys.executable, f"{HERE}/watch.py"], env={**os.environ, "SERVER": U + "/srv", "APP": U + "/app", "GH_API": U, "REPO": "x/y", "GH_TOKEN": "tok", "WATCH_WAIT": "0", "OWNER_LOGIN": "him", "no_proxy": "127.0.0.1", "NO_PROXY": "127.0.0.1"}, capture_output=True, text=True)
r = run(); ok(r.stdout.count("PASS") == 4 and not S["issues"], "all well: no message", r.stdout + r.stderr)
S["blips"] = 2; run(); ok(not S["issues"], "a short trouble: no message")
S["down"] = {"assistant"}; run(); b = S["issues"][0]["body"] if S["issues"] else ""; ok(len(S["issues"]) == 1 and b.startswith("@him") and "The assistant does not answer." in b and "What to do" in b and "app does not open" not in b, "it stopped: one message in plain words", b)
run(); ok(len(S["issues"]) == 1, "the next day the same message is not written again")
S["down"] = set(); run(); ok(S["issues"][0]["state"] == "closed" and "works again" in S["notes"][0], "repaired: it says so and closes")
S["down"] = {"server"}; r = run(); ok(len(S["issues"]) == 2 and "assistant" not in r.stdout, "the server is down: only that is said, not three things", r.stdout)
os.remove("/tmp/watch.mp3"); print("\nAll checks passed" if not bad else f"\n{len(bad)} failed"); sys.exit(1 if bad else 0)
