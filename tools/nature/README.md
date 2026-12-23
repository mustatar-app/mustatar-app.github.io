# How the pictures in `nat/` were made

Everything the living sky shows was made for Mustatar in 3D with free programs, and can be made again here.
Needed: `pip install bpy==5.3.1 OpenEXR opencv-python-headless scipy pillow`, a C compiler, the MakeHuman base body
(github.com/makehumancommunity/makehuman, CC0, unpacked as `mh/`), and `stars.6.json` of d3-celestial.
Run in this folder (about three hours on two processors):

1. `gcc -O3 -march=native -ffast-math uplift.c -o uplift -lm && ./uplift` — mountains and hills cut by rivers.
2. `python3 far.py`, `mid.py`, `fg.py` (wide screens), then each again with `phone` (sharper, narrower) — soft green
   hills with scattered round trees, the mountains behind them, and the height he stands on: fresh grass, poppies, daisies
   and cornflowers, a winding path; `python3 near.py` — the old tree beside the lake (`leafy.py` grows it: branches reach for
   the light, every twig carries leaves). One at a time: the mountains need about 5 GB of memory.
3. `python3 person.py` and `person.py umbrella` — the person seen from behind: a white thobe above the ankle, a white cap, a
   brown wool shawl; `person.py plain` — without the shawl; `person.py jacket` — the figure of Inetaf (dark parka, fur hood,
   golden scarf), each also with `umbrella`. The cloth falls by simulation. `who.py` makes the small pictures to choose from.
   `person.py close` makes a quick picture from near by.
   After a change to the hill run `fit.py fgp`: it says how far each line of the path is (used for the shadow in `nature.js`).
4. `gcc … clouds.c -o clouds && ./clouds 0 2679 720 2.0 .55 .47 .035 9 c0.f32`, then `loop` of `cl.py` — clouds the light goes through.
5. `python3 sky_lut.py`, `mw.py`, `stars.py stars.6.json stars.bin` — the colour of a clear sky, the Milky Way, the real stars.
6. `python3 pack.py far mid fg farp midp fgp near person personu person_j personu_j person_t personu_t sky clouds night` — the small files of `nat/`.

Each layer is one picture of four parts: the bare colour, three lights (open sky, sun behind us, sun ahead), the shape, and
(sun from the side, distance, how much it moves in the wind). `nature.js` puts them together for any hour and weather.
After changing a picture raise `EDITION` in `nature.js`, so phones fetch the new one.
