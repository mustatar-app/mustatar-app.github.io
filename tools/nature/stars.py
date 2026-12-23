# the real stars down to magnitude 6 (d3-celestial, data/stars.6.json, BSD-3-Clause) → stars.bin: 6 bytes a star (right ascension, declination, brightness, colour)
import json, struct, sys
out = bytearray()
for f in sorted(json.load(open(sys.argv[1]))['features'], key=lambda f: float(f['properties']['mag'])):
    ra, de = f['geometry']['coordinates']; m = float(f['properties']['mag']); bv = float(f['properties'].get('bv') or .5)
    out += struct.pack('<HHBB', int((ra % 360) / 360 * 65536) & 65535, round((de + 90) / 180 * 65535), max(0, min(255, round((m + 2) / 9 * 255))), max(0, min(255, round((bv + .4) / 2.4 * 255))))
open(sys.argv[2], 'wb').write(out)
