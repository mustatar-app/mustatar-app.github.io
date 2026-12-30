import subprocess, os
subprocess.run("sudo apt-get install -y -qq espeak-ng > /dev/null; WATCH_WAIT=20 python3 tests/watch.py", shell=True)
