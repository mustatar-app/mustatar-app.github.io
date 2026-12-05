"""Builds the printed-Mushaf pages (Madinah Mushaf 1441H, King Fahd Complex QCF4 script) for the Quran reader.
Input: the quran-qcf4 package (npm pack quran-qcf4; MIT data, KFGQPC fonts for Quran display only).
Output: data/mushaf.json (all 604 pages, line by line) and mushaf/fonts/*.woff2 (47 page fonts + the header font).
Run: python3 tools/build_mushaf.py /path/to/quran-qcf4/package"""
import json, os, shutil, sys
src = sys.argv[1] if len(sys.argv) > 1 else 'node_modules/quran-qcf4'
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
pages = []
for n in range(1, 605):
    p = json.load(open(os.path.join(src, 'pages', f'{n:03d}.json')))
    font = int(p['font'].rsplit('_', 1)[1])
    lines = []
    for l in p['lines']:
        ws = l['words']
        t = ws[0]['type']
        if t == 'surah_header':
            lines.append(['h', ws[0]['sura'], ws[0]['code']])
        elif t == 'bismillah':
            f = ws[0]['font']
            lines.append(['b', ws[0]['code'], 0 if f.endswith('QBSML') else int(f.rsplit('_', 1)[1])])
        else:
            txt = ''.join(chr(w['code']) for w in ws)
            runs = []
            for w in ws:
                s, a = map(int, w['verse_key'].split(':'))
                if runs and runs[-3] == s and runs[-2] == a: runs[-1] += 1
                else: runs += [s, a, 1]
            quarter = [i for i, w in enumerate(ws) if w['type'] == 'quarter']
            lines.append([txt, runs] + ([quarter] if quarter else []))
    pages.append([font, lines])
out = os.path.join(root, 'data', 'mushaf.json')
json.dump({'v': 1, 'script': 'QCF4 Hafs (Madinah Mushaf 1441H, King Fahd Complex)', 'pages': pages}, open(out, 'w'), ensure_ascii=False, separators=(',', ':'))
# the app's page numbers (data/q/meta.json) follow this printed Mushaf: a verse is on the page where it begins
mp = os.path.join(root, 'data', 'q', 'meta.json'); meta = json.load(open(mp))
first = {}
for i, (_, lines) in enumerate(pages):
    for l in lines:
        if l[0] in ('h', 'b'): continue
        r = l[1]
        for j in range(0, len(r), 3): first.setdefault((r[j], r[j + 1]), i + 1)
k = 0; changed = 0
for s_, row in enumerate(meta['s'], 1):
    for a in range(1, row[4] + 1):
        if meta['page'][k] != first[(s_, a)]: meta['page'][k] = first[(s_, a)]; changed += 1
        k += 1
if changed: json.dump(meta, open(mp, 'w'), ensure_ascii=False, separators=(',', ':'))
print('page numbers updated for', changed, 'verses')
fd = os.path.join(root, 'mushaf', 'fonts'); os.makedirs(fd, exist_ok=True)
for f in os.listdir(os.path.join(src, 'fonts-woff2')):
    if f.endswith('.woff2'): shutil.copy(os.path.join(src, 'fonts-woff2', f), os.path.join(fd, f.replace('_W.woff2', '.woff2')))
print(out, os.path.getsize(out), 'bytes;', len(os.listdir(fd)), 'fonts')
