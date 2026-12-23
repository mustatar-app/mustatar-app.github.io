# How the pictures in `nat/` were made

Everything the living sky shows was made for Mustatar in 3D with free programs, and can be made again here.
Needed: `pip install bpy==5.3.1 OpenEXR opencv-python-headless scipy pillow`, a C compiler, the MakeHuman base body
(github.com/makehumancommunity/makehuman, CC0, unpacked as `mh/`), and `stars.6.json` of d3-celestial.
Run in this folder (about three hours on two processors):

1. `gcc -O3 -march=native -ffast-math uplift.c -o uplift -lm && ./uplift` — mountains and hills cut by rivers.
2. `python3 far.py`, `mid.py`, `fg.py` (wide screens), then each again with `phone` (sharper, narrower) — the mountains, the
   forest, and the hill with its grass, path, flowers and stones.
3. `python3 person.py` and `person.py umbrella` — the person in a coat, seen from behind; the cloth falls by simulation.
4. `gcc … clouds.c -o clouds && ./clouds`, `python3 cl.py` — clouds the light goes through.
5. `python3 sky_lut.py`, `mw.py`, `stars.py stars.6.json stars.bin` — the colour of a clear sky, the Milky Way, the real stars.
6. `python3 pack.py far mid fg farp midp fgp person personu sky clouds night` — the small files of `nat/`.

Each layer is one picture of four parts: the bare colour, three lights (open sky, sun behind us, sun ahead), the shape, and
(sun from the side, distance, how much it moves in the wind). `nature.js` puts them together for any hour and weather.
After changing a picture raise `EDITION` in `nature.js`, so phones fetch the new one.
