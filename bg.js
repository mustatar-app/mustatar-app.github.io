/* Mustatar — backgrounds for a note, a lesson card, or the whole app (Me → Appearance → Theme → Nature): real nature
   only — green hills, rain, forest mist, a stream, the breeze, a fresh morning — and plain paper (dots, ruled).
   The owner's rule: no lanterns, candles, mosques or crescents as decoration. Everything is drawn here, so nothing is
   downloaded and it works offline. */
(() => {
'use strict';
const J = window.JN; if (!J) return;
const { store } = J;
const AR = () => window.ZadLang === 'ar';
const enc = s => "url('data:image/svg+xml," + encodeURIComponent(s).replace(/'/g, '%27') + "')";
/* nature scenes: greenery, rain, breeze, water and open sky, drawn in layers that grow paler with distance like real
   air does. `land` is the ground alone (for a note: it rises out of the note's own colour); `sky` is behind it. */
const rnd = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const f1 = n => Math.round(n * 10) / 10;
// a natural ridge: a few slow waves added together
function ridge(seed, y, amp, w = 400, h = 260, step = 20) {
  const r = rnd(seed), k = [0, 1, 2].map(i => [amp / (1 + i * 1.3), (0.9 + r() * 0.8) * (i + 1), r() * 6.3]);
  const pts = []; for (let x = 0; x <= w; x += step) pts.push([x, f1(y + k.reduce((s, [a, b, c]) => s + a * Math.sin(b * x / w * 6.28 + c), 0) * 0.5)]);
  let d = `M0 ${h}V${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; d += `C${f1(x0 + step / 2)} ${y0} ${f1(x1 - step / 2)} ${y1} ${x1} ${y1}`; }
  return { d: d + `V${h}z`, at: x => pts[Math.min(pts.length - 1, Math.max(0, Math.round(x / step)))][1] };
}
const pine = (x, y, h) => { const w = h * .34; let d = ''; for (let i = 0; i < 4; i++) { const t = y - h + h * .2 * i, b = t + h * .36, k = w * (.34 + i * .22) / 1; d += `M${f1(x)} ${f1(t)}L${f1(x + k)} ${f1(b)}Q${f1(x)} ${f1(b - h * .05)} ${f1(x - k)} ${f1(b)}z`; } return d + `M${f1(x - h * .02)} ${f1(y - h * .1)}h${f1(h * .04)}V${f1(y + 4)}h-${f1(h * .04)}z`; };
const oak = (x, y, h, r) => { let d = `M${f1(x - h * .03)} ${f1(y - h * .5)}h${f1(h * .06)}V${f1(y + 3)}h-${f1(h * .06)}z`; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28, R = h * (.17 + r() * .07), cx = x + Math.cos(a) * h * .2, cy = y - h * .64 + Math.sin(a) * h * .15; d += `M${f1(cx - R)} ${f1(cy)}a${f1(R)} ${f1(R)} 0 1 0 ${f1(2 * R)} 0a${f1(R)} ${f1(R)} 0 1 0 -${f1(2 * R)} 0`; } return d; };
// grass in the wind: every blade leans the same way, not equally
function grass(seed, y, n, hMin, hMax, lean = 10, w = 400) {
  const r = rnd(seed); let d = '';
  for (let i = 0; i < n; i++) { const x = r() * (w + 20) - 10, h = hMin + r() * (hMax - hMin), l = lean * (.4 + r()) * h / hMax, b = 1.1 + r() * 1.2, by = y + r() * 10;
    d += `M${f1(x - b)} ${f1(by)}Q${f1(x + l * .2)} ${f1(by - h * .6)} ${f1(x + l)} ${f1(by - h)}Q${f1(x + l * .3 + b)} ${f1(by - h * .5)} ${f1(x + b)} ${f1(by)}z`; }
  return d;
}
const leaf = (x, y, s, a) => `<path transform="translate(${x} ${y}) rotate(${a}) scale(${s})" d="M0 0C6-9 20-11 30 0 20 9 6 8 0 0z"/>`;
const lg = (id, stops, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('')}</linearGradient>`;
const mist = (y, h, o, c = '#fff') => `<rect x="0" y="${y}" width="400" height="${h}" fill="${c}" fill-opacity="${o}" filter="url(#b)"/>`;
const BLUR = '<filter id="b" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="9"/></filter>';
const cloud = (x, y, s, o) => `<g transform="translate(${x} ${y}) scale(${s})" fill="#fff" fill-opacity="${o}" filter="url(#b)"><ellipse cx="0" cy="0" rx="46" ry="14"/><ellipse cx="-16" cy="-10" rx="22" ry="14"/><ellipse cx="14" cy="-14" rx="26" ry="17"/></g>`;

const N = {
  meadow: { en: 'Green hills', ar: 'تلال خضراء', sky: [[0, '#A9D3E6'], [.45, '#DCEEF0'], [.7, '#F4F7E6']],
    clouds: [[90, 170, 1.3, .8], [310, 100, 1, .7], [240, 260, 1.6, .6]],
    land: () => { const a = ridge(7, 96, 34), b = ridge(23, 130, 40), c = ridge(41, 172, 34), r = rnd(5); let far = '', near = '';
      for (let i = 0; i < 16; i++) { const x = r() * 400; far += oak(x, b.at(x) + 2, 12 + r() * 9, r); }
      near = oak(322, c.at(322) + 3, 74, r) + oak(356, c.at(356) + 4, 50, r);
      let fl = ''; for (let i = 0; i < 22; i++) fl += `<circle cx="${f1(r() * 400)}" cy="${f1(212 + r() * 30)}" r="${f1(1.3 + r() * 1.3)}" fill="${['#fff', '#FFE58A', '#F6C7D6'][i % 3]}"/>`;
      return `<path d="${a.d}" fill="#B9D9BE"/><path d="${b.d}" fill="#8CC08B"/><path d="${far}" fill="#6EA977"/><path d="${c.d}" fill="url(#g1)"/><path d="${near}" fill="#3F7F4C"/><path d="${grass(9, 252, 150, 14, 34)}" fill="#3C7F47"/>${fl}<path d="${grass(13, 262, 170, 18, 46, 14)}" fill="#2C6638"/>`; },
    defs: lg('g1', [[0, '#7DB877'], [1, '#4C8F55']]) },
  rain: { en: 'Rain', ar: 'مطر', sky: [[0, '#9FB6B9'], [.45, '#C3D2D0'], [.75, '#DEE7E3']],
    clouds: [[80, 60, 2.4, .35], [300, 90, 2.6, .3], [190, 190, 2, .3]], rain: true,
    land: () => { const a = ridge(17, 80, 46), b = ridge(29, 122, 40), c = ridge(53, 168, 28), r = rnd(11); let p = '', q = '', d = '';
      for (let i = 0; i < 26; i++) { const x = r() * 400; p += pine(x, b.at(x) + 5, 20 + r() * 18); }
      for (let i = 0; i < 15; i++) { const x = r() * 400; q += pine(x, c.at(x) + 8, 40 + r() * 34); }
      const s = rnd(77); for (let i = 0; i < 90; i++) { const x = s() * 420, y = s() * 250, l = 9 + s() * 15; d += `M${f1(x)} ${f1(y)}l${f1(-l * .16)} ${f1(l)}`; }
      return `<path d="${a.d}" fill="#A4B9B2"/>${mist(96, 40, .35)}<path d="${b.d}${p}" fill="#7C9B8E"/>${mist(146, 34, .32)}<path d="${c.d}${q}" fill="#4F7A66"/><path d="${grass(3, 262, 170, 16, 44, 12)}" fill="#2F5D47"/><path d="${d}" stroke="#fff" stroke-opacity=".5" stroke-width=".9" stroke-linecap="round" fill="none"/>`; } },
  forest: { en: 'Misty forest', ar: 'غابة وضباب', sky: [[0, '#C9DAD4'], [.5, '#E6EEE8'], [.8, '#F4F6EE']],
    clouds: [[200, 220, 3, .5]],
    land: () => { const L = [[61, 60, 30, '#BFD2C7', 26, 26, 14], [67, 98, 32, '#93B3A2', 26, 40, 20], [71, 142, 30, '#5F8D77', 19, 62, 26], [83, 196, 24, '#2F6350', 13, 96, 34]];
      return L.map(([s, y, am, c, n, h, dh], i) => { const k = ridge(s, y, am), r = rnd(s + 3); let p = ''; for (let j = 0; j < n; j++) { const x = (j + r() * .9) / n * 410 - 5; const t = h + r() * dh; p += pine(x, k.at(x) + t * .3, t * 1.25); } return `<path d="${k.d}${p}" fill="${c}"/>${i < 3 ? mist(y + 14, 34, .42, '#DDE9E2') : ''}`; }).join(''); } },
  river: { en: 'Stream', ar: 'جدول ماء', sky: [[0, '#B5D8E8'], [.5, '#E3F0EE'], [.75, '#F6F7E8']],
    clouds: [[110, 130, 1.5, .75], [300, 210, 1.3, .6]],
    land: () => { const a = ridge(31, 76, 50), b = ridge(37, 112, 26), r = rnd(19); let t = '', st = '';
      for (let i = 0; i < 22; i++) { const x = r() * 400; t += oak(x, b.at(x) + 4, 18 + r() * 16, r); }
      for (const [x, y, s] of [[128, 218, 13], [150, 226, 8], [268, 206, 10], [284, 216, 15], [212, 172, 5], [96, 240, 10]]) st += `<ellipse cx="${x}" cy="${y}" rx="${s}" ry="${f1(s * .55)}" fill="#8D9A94"/><ellipse cx="${f1(x - s * .2)}" cy="${f1(y - s * .18)}" rx="${f1(s * .6)}" ry="${f1(s * .25)}" fill="#B9C4BD"/>`;
      return `<path d="${a.d}" fill="#B4D2C6"/><path d="${b.d}${t}" fill="#7FB182"/><path d="M0 134C70 126 140 130 214 132S340 126 400 136V260H0z" fill="#6FAE6C"/>
        <path d="M206 134C236 146 184 154 206 168S282 186 236 210 96 236 70 260H330C312 244 340 222 320 200S246 172 250 158 244 142 222 134z" fill="url(#w1)"/>
        <g fill="none" stroke="#fff" stroke-opacity=".65" stroke-width="1.4" stroke-linecap="round"><path d="M216 150q8 3 16 1M214 176q18 5 34 1M196 204q30 7 62 0M176 232q40 8 84 1M232 190q16 4 32 1M140 248q22 4 44 0"/></g>${st}
        <path d="${grass(21, 262, 90, 16, 40, 12, 120)}" fill="#3B7E48"/><g transform="translate(300 0)"><path d="${grass(27, 262, 80, 18, 46, 12, 110)}" fill="#2F6C3E"/></g>`; },
    defs: lg('w1', [[0, '#CFE7EC'], [.5, '#86BFD0'], [1, '#4E93AE']]) },
  breeze: { en: 'Breeze', ar: 'نسيم', sky: [[0, '#8EC5E3'], [.5, '#CBE6F0'], [.8, '#EFF7F0']],
    clouds: [[90, 120, 1.7, .9], [300, 210, 2, .85], [160, 320, 1.4, .7], [340, 60, 1.1, .7]],
    land: () => { const a = ridge(43, 176, 22), b = ridge(47, 206, 18), r = rnd(33); let lv = ''; const cs = ['#7DB46C', '#A8C95F', '#5E9E5B', '#C9D27A'];
      for (let i = 0; i < 15; i++) lv += `<g fill="${cs[i % 4]}">${leaf(f1(r() * 380 + 5), f1(20 + r() * 150), f1(.32 + r() * .34), f1(r() * 90 - 45))}</g>`;
      return `<g fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="2" stroke-linecap="round"><path d="M20 66c60-16 110 14 170 0s60-26 44-34-26 8-12 14"/><path d="M130 116c60-14 110 12 170-2s56-26 40-32-24 8-10 13"/><path d="M0 146c40-10 80 8 130-2"/></g>${lv}<path d="${a.d}" fill="#A9D0A0"/><path d="${b.d}" fill="#74B06E"/><path d="${grass(51, 262, 230, 24, 66, 34)}" fill="#4A8F50"/><path d="${grass(57, 264, 120, 20, 46, 26)}" fill="#2F6E3E"/>`; } },
  morning: { en: 'Fresh morning', ar: 'صباح منعش', sky: [[0, '#9CC3DA'], [.42, '#E6E6D4'], [.62, '#FBE6BE']],
    clouds: [[100, 150, 1.8, .6], [320, 110, 1.4, .5]],
    land: () => { const a = ridge(59, 70, 56), b = ridge(73, 104, 34), r = rnd(39); let t = '', rd = '';
      for (let i = 0; i < 24; i++) { const x = r() * 400; t += pine(x, 128, 14 + r() * 16); }
      for (let i = 0; i < 26; i++) { const x = r() < .55 ? r() * 110 : 300 + r() * 100, h = 50 + r() * 50; rd += `M${f1(x)} 262Q${f1(x + 2)} ${f1(262 - h * .6)} ${f1(x + 7)} ${f1(262 - h)}`; }
      return `<path d="${a.d}" fill="#B3CBCB"/><path d="${b.d}" fill="#87AFA2"/><path d="${t}M0 124H400V134H0z" fill="#4F8570"/><rect y="132" width="400" height="128" fill="url(#w2)"/>${mist(122, 18, .55)}
        <g stroke="#FFF6DC" stroke-opacity=".8" stroke-width="1.6" stroke-linecap="round"><path d="M176 150h54M186 162h36M168 176h66M188 192h30M160 208h70M182 226h42"/></g><path d="${rd}" stroke="#2F6650" stroke-width="2" fill="none" stroke-linecap="round"/><path d="${grass(63, 264, 90, 12, 30, 9)}" fill="#2F6650"/>`; },
    sun: [204, 398, 30], defs: lg('w2', [[0, '#DDE3CF'], [.5, '#A9CACB'], [1, '#6FA3B0']]) },
};
const nature = (id, wall) => { const s = N[id], d = `<defs>${BLUR}${s.defs || ''}${wall ? lg('s', s.sky) : ''}</defs>`;
  return wall ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 800" preserveAspectRatio="xMidYMax slice">${d}<rect width="400" height="800" fill="url(#s)"/>${s.sun ? `<circle cx="${s.sun[0]}" cy="${s.sun[1]}" r="${s.sun[2] * 2.4}" fill="#FFF1C9" fill-opacity=".55" filter="url(#b)"/><circle cx="${s.sun[0]}" cy="${s.sun[1]}" r="${s.sun[2]}" fill="#FFF7DF"/>` : ''}${s.clouds.map(c => cloud(...c)).join('')}<g transform="translate(-100 410) scale(1.5)">${s.land()}</g></svg>`
    : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 260" preserveAspectRatio="xMidYMax slice">${d}${s.land()}</svg>`; };

// a tile: repeated; a scene: one drawing at the bottom of the card or the screen
const P = {
  leaves: { en: 'Leaves', ar: 'أوراق', tint: '#2f7d4f', kind: 'tile', size: 120, svg: c => `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><g fill="${c}" fill-opacity="0.14"><path d="M20 40c10-22 34-26 40-24-2 8-8 34-34 38-4 0-6-6-6-14z"/><path d="M80 96c4-18 24-26 32-24-2 8-10 28-28 30-3 0-4-3-4-6z"/><path d="M78 24c14 2 22 16 20 24-8 0-22-4-24-16 0-4 2-8 4-8z"/></g><g stroke="${c}" stroke-opacity="0.2" fill="none" stroke-width="1.4"><path d="M24 50c8-10 18-20 32-30M84 100c6-8 14-16 26-24M80 28c6 6 12 12 16 18"/></g></svg>` },
  waves: { en: 'Waves', ar: 'أمواج', tint: '#2a6db0', kind: 'tile', size: 140, svg: c => `<svg xmlns="http://www.w3.org/2000/svg" width="140" height="70" viewBox="0 0 140 70"><g fill="none" stroke="${c}" stroke-opacity="0.18" stroke-width="2"><path d="M0 20c17 0 17-12 35-12s18 12 35 12 18-12 35-12 18 12 35 12"/><path d="M0 50c17 0 17-12 35-12s18 12 35 12 18-12 35-12 18 12 35 12" stroke-opacity="0.12"/></g></svg>` },
  stars: { en: 'Night', ar: 'ليل', tint: '#3a3f8f', kind: 'tile', size: 160, svg: c => `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><g fill="${c}" fill-opacity="0.23"><circle cx="20" cy="30" r="1.6"/><circle cx="90" cy="18" r="1.2"/><circle cx="140" cy="60" r="1.8"/><circle cx="60" cy="90" r="1.3"/><circle cx="120" cy="130" r="1.5"/><circle cx="30" cy="140" r="1.1"/><path d="M110 92l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/><path d="M38 60l1.5 3.5 3.5 1.5-3.5 1.5-1.5 3.5-1.5-3.5-3.5-1.5 3.5-1.5z"/></g></svg>` },
  geo: { en: 'Pattern', ar: 'زخرفة', tint: '#8a6a2b', kind: 'tile', size: 80, svg: c => `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80"><g fill="none" stroke="${c}" stroke-opacity="0.17" stroke-width="1.3"><path d="M40 14l7.6 18.4L66 40l-18.4 7.6L40 66l-7.6-18.4L14 40l18.4-7.6z"/><rect x="24" y="24" width="32" height="32" transform="rotate(45 40 40)"/><rect x="24" y="24" width="32" height="32"/><path d="M0 0l14 14M80 0L66 14M0 80l14-14M80 80L66 66"/></g></svg>` },
  dots: { en: 'Dots', ar: 'نقاط', tint: '#6b6f7a', kind: 'tile', size: 22, svg: c => `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 22 22"><circle cx="11" cy="11" r="1.4" fill="${c}" fill-opacity="0.23"/></svg>` },
  ruled: { en: 'Notebook', ar: 'دفتر', tint: '#4a78c2', kind: 'tile', size: 28, svg: c => `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28"><path d="M0 27.5h28" stroke="${c}" stroke-opacity="0.18" stroke-width="1"/></svg>` },
  dunes: { en: 'Desert', ar: 'صحراء', tint: '#b9803a', kind: 'scene', svg: c => `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="120" viewBox="0 0 400 120" preserveAspectRatio="none"><path d="M0 70c60-30 120-30 190 0s140 20 210-10v60H0z" fill="${c}" fill-opacity="0.14"/><path d="M0 95c80-25 150-20 230 5s120 10 170-5v25H0z" fill="${c}" fill-opacity="0.21"/><circle cx="330" cy="30" r="14" fill="${c}" fill-opacity="0.16"/></svg>` },
  hills: { en: 'Mountains', ar: 'جبال', tint: '#3f7a6a', kind: 'scene', svg: c => `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="120" viewBox="0 0 400 120" preserveAspectRatio="none"><path d="M0 120V80l70-50 60 40 70-60 90 70 50-30 60 40v30z" fill="${c}" fill-opacity="0.13"/><path d="M0 120v-20l90-30 80 25 90-35 140 40v20z" fill="${c}" fill-opacity="0.21"/></svg>` },

  // wallpapers: fill the whole screen behind frosted-glass cards
  desert: { en: 'Desert wallpaper', ar: 'خلفية صحراء', kind: 'wall', svg: () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F6C9A0"/><stop offset=".45" stop-color="#F2A877"/><stop offset="1" stop-color="#C9744A"/></linearGradient></defs><rect width="400" height="800" fill="url(#s)"/><circle cx="300" cy="300" r="46" fill="#FFE2B8" fill-opacity=".85"/><path d="M0 520c90-60 190-60 260-10s100 40 140 20v270H0z" fill="#D98A5A"/><path d="M0 600c110-50 220-40 300 0s70 20 100 10v190H0z" fill="#B9663D"/><path d="M0 690c90-30 200-26 280 6s90 14 120 4v100H0z" fill="#8E4A2C"/></svg>` },
  nightsky: { en: 'Night wallpaper', ar: 'خلفية ليل', kind: 'wall', svg: () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="n" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0E1530"/><stop offset=".6" stop-color="#1E2A55"/><stop offset="1" stop-color="#3A3266"/></linearGradient></defs><rect width="400" height="800" fill="url(#n)"/><g fill="#fff" fill-opacity=".7"><circle cx="40" cy="80" r="1.4"/><circle cx="120" cy="40" r="1"/><circle cx="210" cy="120" r="1.6"/><circle cx="330" cy="70" r="1.2"/><circle cx="70" cy="220" r="1"/><circle cx="260" cy="250" r="1.3"/><circle cx="360" cy="200" r="1"/><circle cx="150" cy="320" r="1.2"/></g><path d="M0 700c80-40 160-40 230-10s120 30 170 10v100H0z" fill="#121A38"/></svg>` },
  // illustrations: drawn scenes in full colour, sitting at the bottom of the note (in the spirit of Keep, made for Mustatar)
  books: { en: 'Books', ar: 'كتب', kind: 'art', svg: () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 160" preserveAspectRatio="xMaxYMax meet"><rect x="150" y="132" width="140" height="22" rx="3" fill="#2E5E9E"/><rect x="160" y="110" width="120" height="22" rx="3" fill="#C2513F"/><rect x="146" y="88" width="128" height="22" rx="3" fill="#2E7D6B"/><rect x="170" y="66" width="104" height="22" rx="3" fill="#E0A43A"/><g fill="#fff" fill-opacity=".55"><rect x="162" y="140" width="60" height="4" rx="2"/><rect x="172" y="118" width="50" height="4" rx="2"/><rect x="158" y="96" width="56" height="4" rx="2"/><rect x="182" y="74" width="44" height="4" rx="2"/></g><path d="M110 154l40-64 8 5-40 64-11 4z" fill="#5A4A8A"/><path d="M150 90l8 5 4-7-8-5z" fill="#E0A43A"/></svg>` },
  coffee: { en: 'Tea & dates', ar: 'شاي وتمر', kind: 'art', svg: () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 160" preserveAspectRatio="xMaxYMax meet"><ellipse cx="220" cy="150" rx="70" ry="9" fill="#000" fill-opacity=".08"/><path d="M180 96h70v20a35 35 0 0 1-70 0z" fill="#E9E2D6"/><path d="M250 104h8a12 12 0 0 1 0 24h-10" fill="none" stroke="#E9E2D6" stroke-width="6"/><path d="M186 100h58v10h-58z" fill="#B5652B"/><g fill="none" stroke="#B9A88F" stroke-width="3" stroke-linecap="round"><path d="M200 86c-6-8 6-12 0-22"/><path d="M216 86c-6-8 6-12 0-22"/><path d="M232 86c-6-8 6-12 0-22"/></g><g fill="#6B3A1E"><ellipse cx="120" cy="146" rx="14" ry="8"/><ellipse cx="146" cy="148" rx="13" ry="7"/><ellipse cx="132" cy="136" rx="13" ry="7"/></g></svg>` },
  travel: { en: 'Travel', ar: 'سفر', kind: 'art', svg: () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 160" preserveAspectRatio="xMaxYMax meet"><g fill="#fff" fill-opacity=".8"><ellipse cx="90" cy="120" rx="34" ry="12"/><ellipse cx="240" cy="40" rx="30" ry="10"/></g><path d="M40 150c60-40 140-30 220-90" fill="none" stroke="#7FA8D6" stroke-width="3" stroke-dasharray="6 7"/><g transform="translate(250 54) rotate(-28)"><path d="M-20 0h40l8 4-8 4h-40z" fill="#2E5E9E"/><path d="M-4 0l-12-16h8l14 16zM-4 8l-12 16h8l14-16zM-18 4l-8-8h6l6 8z" fill="#5C86C4"/></g><circle cx="60" cy="40" r="14" fill="#F2C14E"/></svg>` },
  garden: { en: 'Garden', ar: 'حديقة', kind: 'art', svg: () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 160" preserveAspectRatio="xMaxYMax meet"><path d="M240 160c0-60 10-90 40-120-20 40-24 80-24 120z" fill="#3E9C5F"/><path d="M262 160c-6-50-36-70-70-76 34 16 50 40 54 76z" fill="#2F7D4F"/><path d="M214 160c4-40 26-62 56-66-26 14-40 38-42 66z" fill="#5BB37A"/><circle cx="170" cy="120" r="10" fill="#F28FB1"/><circle cx="170" cy="120" r="4" fill="#F2C14E"/><path d="M170 130v30" stroke="#2F7D4F" stroke-width="3"/><circle cx="140" cy="132" r="8" fill="#B59CFF"/><circle cx="140" cy="132" r="3" fill="#F2C14E"/><path d="M140 140v20" stroke="#2F7D4F" stroke-width="3"/><path d="M152 150c-8-6-14-4-18 0 8 2 12 4 18 0z" fill="#5BB37A"/></svg>` },
  sea: { en: 'Sea', ar: 'بحر', kind: 'art', svg: () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 160" preserveAspectRatio="xMaxYMax meet"><circle cx="230" cy="96" r="26" fill="#F5A35C"/><path d="M0 112h300v48H0z" fill="#3D7FC2"/><path d="M0 112c20-6 40 6 60 0s40 6 60 0 40 6 60 0 40 6 60 0 40 6 60 0" fill="none" stroke="#9CC4EC" stroke-width="3"/><path d="M0 132c20-5 40 5 60 0s40 5 60 0 40 5 60 0 40 5 60 0 40 5 60 0" fill="none" stroke="#7FB0E0" stroke-width="2"/><path d="M110 108h40l-8 10h-26z" fill="#6B3A1E"/><path d="M128 108V70l20 34z" fill="#fff"/></svg>` },
  palms: { en: 'Palms at night', ar: 'نخيل وليل', kind: 'art', svg: () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 160" preserveAspectRatio="xMaxYMax meet"><g fill="#F2E3A6"><circle cx="120" cy="24" r="1.6"/><circle cx="170" cy="40" r="1.3"/><circle cx="100" cy="70" r="1.2"/><circle cx="200" cy="18" r="1.5"/></g><path d="M0 140c80-20 200-20 300-4v24H0z" fill="#C49A5A"/><path d="M250 150c-2-40 2-70 10-96" stroke="#5B3A1E" stroke-width="7" fill="none" stroke-linecap="round"/><g fill="#2F7D4F"><path d="M260 54c-24-10-44-4-56 10 22-8 40-6 56-10z"/><path d="M260 54c24-12 40-6 46 2-18-4-30-2-46-2z"/><path d="M260 54c-6-20-24-30-40-30 18 10 30 20 40 30z"/><path d="M260 54c8-18 26-26 38-22-16 6-28 14-38 22z"/><path d="M260 54c-18 4-30 18-32 34 10-16 20-26 32-34z"/></g></svg>` },
  tasks: { en: 'To-do', ar: 'مهام', kind: 'art', svg: () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 160" preserveAspectRatio="xMaxYMax meet"><rect x="186" y="40" width="96" height="118" rx="8" fill="#E9E2D6"/><rect x="214" y="32" width="40" height="16" rx="5" fill="#8A6A2B"/><g fill="none" stroke-width="4" stroke-linecap="round"><path d="M200 70l6 6 12-12" stroke="#2E7D6B"/><path d="M200 100l6 6 12-12" stroke="#2E7D6B"/><path d="M226 70h44M226 100h44M226 130h34" stroke="#B9A88F"/></g><rect x="198" y="122" width="16" height="16" rx="3" fill="none" stroke="#C2513F" stroke-width="3"/><path d="M150 158l30-52 8 5-30 52-10 3z" fill="#E0A43A"/></svg>` },
};
for (const id in N) P[id] = { en: N[id].en, ar: N[id].ar, kind: 'nature', svg: () => nature(id), wall: () => nature(id, true) };
// what can be chosen. The older drawings stay only on the notes that already have them
const NAMES = [...Object.keys(N), 'leaves', 'waves', 'dots', 'ruled'], WALLS = [...Object.keys(N), 'desert', 'nightsky'];
const NOW = { lanterns: 'forest', eid: 'meadow', mosque: 'morning' }, real = id => NOW[id] || id;   // taken out: nature stands in their place
// a scene is a big drawing: written once in the page, and used from there by every note that has it
const written = new Set();
function pic(id, wall) {
  const k = `--nat-${id}${wall ? '-wall' : ''}`;
  if (!written.has(k)) { written.add(k); const st = document.createElement('style'); st.textContent = `:root{${k}:${enc(wall ? P[id].wall() : P[id].svg())}}`; document.head.appendChild(st); }
  return `var(${k})`;
}
const tile = (id, color) => { const p = P[id]; return p ? enc(p.svg(color || p.tint)) : ''; };
// a note or a lesson card: the drawing always stands in a band of its own at the bottom, and never behind the words, so
// every note stays readable in every colour and theme (style.css: [style*="--pic"]). Only dots and lines are paper.
const inner = s => s.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
const strong = s => s.replace(/(fill|stroke)-opacity="(0?\.\d+)"/g, (m, k, v) => `${k}-opacity="${Math.min(.6, v * 2.4).toFixed(2)}"`);   // on its own it may be clearer than behind words
const BAND = {
  desert: () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 110" preserveAspectRatio="xMidYMax slice"><path d="M0 58c90-40 170-40 250-6s110 22 150 4v54H0z" fill="#E8B084"/><path d="M0 80c110-34 210-26 290 0s80 14 110 6v24H0z" fill="#CF8455"/><path d="M0 98c90-18 190-14 270 2s100 8 130 2v8H0z" fill="#A9603A"/></svg>`,
  nightsky: () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 110" preserveAspectRatio="xMidYMax slice"><path d="M0 60c80-34 160-30 230-6s120 18 170-4v60H0z" fill="#46517F"/><path d="M0 84c100-24 210-20 280-2s90 12 120 2v26H0z" fill="#2A335C"/></svg>`,
};
function band(id, color) {
  const p = P[id], c = color || p.tint, size = { art: '84px', tile: '56px' }[p.kind] || '76px';
  const svg = BAND[id] ? BAND[id]()
    : p.kind === 'tile' ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 100" preserveAspectRatio="xMidYMax slice"><defs><pattern id="t" width="${p.size}" height="${/height="(\d+)"/.exec(p.svg(c))[1]}" patternUnits="userSpaceOnUse">${strong(inner(p.svg(c)))}</pattern></defs><rect width="400" height="100" fill="url(#t)"/></svg>`
    : p.kind === 'scene' ? strong(p.svg(c)).replace(/<circle[^>]*>/, '') : p.svg(c);
  return `--pic:${enc(svg)};--pic-h:${size};${p.kind === 'art' ? '--pic-w:auto;--pic-at:right bottom;' : ''}`;
}
function style(id, color) {
  id = real(id); const p = P[id]; if (!p) return '';
  if (p.kind === 'nature') return `--pic:${pic(id)};`;
  return ['dots', 'ruled'].includes(id) ? full(id, color) : band(id, color);
}
// the drawing across the whole element: behind the app (Me → Appearance) and in the small previews
function full(id, color) {
  id = real(id); const p = P[id]; if (!p) return '';
  if (p.kind === 'nature') return `background-image:${pic(id)};background-size:cover;background-position:bottom;`;
  if (p.kind === 'wall') return `background-image:${tile(id, color)};background-size:cover;background-position:center;background-repeat:no-repeat;`;
  if (p.kind === 'art') return `background-image:${tile(id, color)};background-size:100% 62%;background-position:bottom right;background-repeat:no-repeat;`;
  return p.kind === 'tile' ? `background-image:${tile(id, color)};background-size:${p.size}px;background-repeat:repeat;`
    : `background-image:${tile(id, color)};background-size:100% 46%;background-position:bottom;background-repeat:no-repeat;`;
}
// a preview button for a picker: a small window for nature, a round one for paper
const swatch = (id, on) => { const nm = id ? (AR() ? P[id].ar : P[id].en) : (AR() ? 'بلا خلفية' : 'None'), nat = P[id]?.kind === 'nature';
  return `<button type="button" class="bg-sw${nat || P[id]?.kind === 'wall' ? ' nat' : ''}${on ? ' on' : ''}" data-bg="${id}" style="${nat ? `background-image:${pic(id, true)}` : P[id]?.kind === 'tile' ? `background:#F5F4EF ${enc(strong(P[id].svg(P[id].tint)))} center/${Math.min(44, P[id].size / 2)}px` : id ? full(id) : ''}" title="${nm}" aria-label="${nm}">${id ? '' : '⊘'}</button>`; };

/* the whole app: the picture behind everything, alive but quiet: rain falls, leaves pass on the breeze, mist drifts, and
   the picture itself breathes slowly. Nothing moves for people who asked their phone for less motion. */
const LIFE = { rain: '<i class="bl-rain"></i><i class="bl-rain far"></i>', breeze: '<i class="bl-leaf"></i>'.repeat(6), meadow: '<i class="bl-leaf"></i>'.repeat(3), forest: '<i class="bl-mist"></i>', river: '<i class="bl-leaf"></i>'.repeat(2), morning: '<i class="bl-mist"></i>' };
const isNature = () => store.get('theme', 'mustatar') === 'nature';
function current() { const id = real(store.get('appBg', '')); return isNature() ? (WALLS.includes(id) ? id : 'meadow') : P[id]?.kind === 'nature' ? '' : id; }
function draw() {
  const id = current(), root = document.documentElement;
  root.dataset.appBg = id || ''; root.toggleAttribute('data-nature', P[id]?.kind === 'nature');
  let el = document.getElementById('app-bg-layer');
  if (!id || !P[id]) { el?.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'app-bg-layer'; el.setAttribute('aria-hidden', 'true'); document.body.prepend(el); }
  if (P[id].kind === 'nature') { el.removeAttribute('style'); el.innerHTML = `<b style="background-image:${pic(id, true)}"></b>${LIFE[id] || ''}`; return; }
  el.innerHTML = '';
  el.setAttribute('style', full(id) + (P[id].kind === 'scene' ? 'background-size:100% 28%;' : P[id].kind === 'art' ? 'background-size:min(100%, 520px) 30%;opacity:.55;' : ''));
}
function paintSetting() {
  const box = document.getElementById('app-bg'); if (!box) return;
  const cur = current();
  box.innerHTML = (isNature() ? WALLS : ['', 'leaves', 'waves', 'dots', 'ruled', 'desert', 'nightsky']).map(id => swatch(id, id === cur)).join('');
  box.querySelectorAll('[data-bg]').forEach(b => b.onclick = () => { store.set('appBg', b.dataset.bg); window.JundApplyTheme?.(); });
}
window.JundBg = { names: NAMES, walls: WALLS, style, swatch, info: id => P[real(id)], draw, paintSetting, applyApp: () => window.JundApplyTheme?.() };
window.JundBg.applyApp();   // the theme and the picture are set together
})();
