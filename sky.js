/* Mustatar — the living sky. A place that is always there behind the app: a deep colour that moves slowly like real
   light, mountains, a lake, a hill of grass, and the weather: morning, day, sunset, night, rain, a thunderstorm, mist, snow.
   By itself it follows the real sun over the person's city (and the prayers of the day): the colour of the sky, the light
   on the land, and at night the real stars and the real moon; any weather can be chosen instead.
   On Today it is a window above the cards with a small person standing in it (seen from behind, never a face; can be
   hidden). A tap on it steps inside: the whole screen, real recorded sound, and a quiet timer to work by. The finger and
   the tilt of the phone move the camera a little, and near things move more than far ones.
   nature.js draws it (pictures in nat/, about 1.4 MB, fetched once and kept on the phone). It runs at a low, even pace; it
   stops when the app is not looked at, when the phone asks for less motion, and when the battery is low.
   The owner's rule: real nature only — no lanterns, candles, crescents or mosques. */
(() => {
'use strict';
const J = window.JN; if (!J) return;
const { store } = J;
const A = () => window.ZadLang === 'ar', L = (en, ar) => A() ? ar : en;
const $ = (s, r = document) => r.querySelector(s), root = document.documentElement;
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

/* ---------- the weathers. deep: for the night look; light: for the day look (words stay dark on it) ----------
   top, mid, low: the sky from above down to the horizon · glow: the light's colour · cloud · far, near: the land
   base, tint, tint2: the moving colour under the cards
   for nature.js: el, az: height and side of the sun (degrees) · sx: where it stands · disc: seen or not · over: overcast ·
   storm, cirrus, cumulus: clouds · moonE: moonlight · snowG: snow on the ground · airFar, airMid: how much air lies before the
   mountains and the forest · sat, con, expo, skyTint: the last touch of colour */
const W = {
  dawn:   { en: 'Morning', ar: 'الصباح', ic: 'dawn',
    deep: { top: '#141B3C', mid: '#3A3F78', low: '#E29A62', glow: '#FFB768', cloud: '#B98CA0', far: '#4A4A7C', near: '#0F1B2E', base: '#141C52', tint: '#3B3596', tint2: '#6A3A56' },
    light: { top: '#A9CBE6', mid: '#DCE4EA', low: '#FFD9AE', glow: '#FFC98A', cloud: '#FFFFFF', far: '#A9BDCB', near: '#6E9A7B', base: '#F5F4EF', tint: '#FFDFC2', tint2: '#D0E5F6' },
    el: 5.5, az: 0, sx: .040, disc: 1, birds: 1, over: 0, storm: 0, cirrus: .60, cumulus: .28, stars: 1, moonE: 0, rain: 0, snow: 0, snowG: 0, fog: .38, wind: .22, airFar: .30, airMid: .12, sat: 1.12, con: .46, expo: .66, skyTint: [1.0, .97, 1.08], sound: ['birds', 'stream'] },
  day:    { en: 'Day', ar: 'النهار', ic: 'day',
    deep: { top: '#0E2A58', mid: '#23568E', low: '#8DB7C4', glow: '#FFF0C8', cloud: '#D5E2EA', far: '#3A6788', near: '#102E33', base: '#0B2C66', tint: '#054A8B', tint2: '#035359' },
    light: { top: '#6FB2E4', mid: '#B9DDF1', low: '#F1F6EC', glow: '#FFFFFF', cloud: '#FFFFFF', far: '#93B9C2', near: '#4E8F5E', base: '#F3F6F1', tint: '#BFE4F8', tint2: '#CFF0D8' },
    el: 40, az: -140, sx: .05, disc: 0, birds: 1, over: 0, storm: 0, cirrus: .14, cumulus: .96, stars: 1, moonE: 0, rain: 0, snow: 0, snowG: 0, fog: .05, wind: .40, airFar: .34, airMid: .09, sat: 1.02, con: .44, expo: .70, skyTint: [.92, .98, 1.05], sound: ['birds', 'wind'] },
  sunset: { en: 'Sunset', ar: 'الغروب', ic: 'sunset',
    deep: { top: '#1B1740', mid: '#6A2F66', low: '#F08A48', glow: '#FFB04E', cloud: '#E0707A', far: '#5A3560', near: '#1A1226', base: '#261452', tint: '#762A74', tint2: '#80321D' },
    light: { top: '#A9B4E0', mid: '#F0C3C6', low: '#FFCF93', glow: '#FFB65E', cloud: '#FFE3D6', far: '#B79AB4', near: '#6B7F6C', base: '#F8F2EA', tint: '#FFD3B8', tint2: '#E6D0F0' },
    el: 1.0, az: 0, sx: .055, disc: 1, birds: .9, over: 0, storm: 0, cirrus: 1, cumulus: .26, stars: 1, moonE: 0, rain: 0, snow: 0, snowG: 0, fog: .16, wind: .28, airFar: .24, airMid: .06, sat: 1.30, con: .46, expo: .80, skyTint: [1.10, .92, 1.03], sound: ['stream', 'wind'] },
  night:  { en: 'Night', ar: 'الليل', ic: 'night', dark: true,
    deep: { top: '#050914', mid: '#0E1A3A', low: '#26406B', glow: '#9DB9E8', cloud: '#2B3B60', far: '#152444', near: '#060B16', base: '#0F2368', tint: '#2043A0', tint2: '#0F3A4E' },
    light: { top: '#B7BEDD', mid: '#D6D9EA', low: '#EFE9EA', glow: '#FFFFFF', cloud: '#FFFFFF', far: '#AEB4CC', near: '#7C889B', base: '#F3F2F3', tint: '#DEE0F0', tint2: '#ECE2EC' },
    el: -20, az: 0, sx: .05, disc: 0, birds: 0, over: 0, storm: 0, cirrus: 0, cumulus: .10, stars: 1, moonE: .42, rain: 0, snow: 0, snowG: 0, fog: .14, wind: .18, airFar: .20, airMid: .06, sat: 1.05, con: .16, expo: 1, skyTint: [1, 1, 1], sound: ['night', 'stream'] },
  rain:   { en: 'Rain', ar: 'المطر', ic: 'rain',
    deep: { top: '#101A2B', mid: '#22384A', low: '#5E7F88', glow: '#B9D3D3', cloud: '#5B7482', far: '#2F4C5A', near: '#0B1A20', base: '#0C2640', tint: '#125068', tint2: '#26467E' },
    light: { top: '#94AAB6', mid: '#BACBCF', low: '#E2EAE6', glow: '#FFFFFF', cloud: '#F2F6F6', far: '#94ACAE', near: '#51776A', base: '#EFF3F0', tint: '#C4DFEA', tint2: '#CFDEF1' },
    el: 14, az: -100, sx: .05, disc: 0, birds: 0, over: .96, storm: 1, cirrus: 0, cumulus: 0, stars: 0, moonE: 0, rain: .72, snow: 0, snowG: 0, fog: .46, wind: .42, airFar: .80, airMid: .28, sat: 1.12, con: .46, expo: .60, skyTint: [.90, 1, 1.12], sound: ['rain'] },
  storm:  { en: 'Thunderstorm', ar: 'عاصفة رعدية', ic: 'storm', dark: true,
    deep: { top: '#07080F', mid: '#191B30', low: '#3E3F5C', glow: '#B7B4E6', cloud: '#3A3B58', far: '#20223A', near: '#06080E', base: '#0E1238', tint: '#2E2A74', tint2: '#17406A' },
    light: { top: '#7E8596', mid: '#A9AFBB', low: '#D5D8DA', glow: '#FFFFFF', cloud: '#D8DCE2', far: '#8C96A4', near: '#4E6160', base: '#EEF0F1', tint: '#D7DBE4', tint2: '#DFE2E6' },
    el: 3, az: -100, sx: .05, disc: 0, birds: 0, over: 1, storm: 1, cirrus: 0, cumulus: 0, stars: 0, moonE: 0, rain: 1, snow: 0, snowG: 0, fog: .30, wind: 1, airFar: .62, airMid: .20, sat: 1.12, con: .52, expo: .38, skyTint: [.92, .97, 1.16], sound: ['rain', 'wind', 'thunder'] },
  mist:   { en: 'Mist', ar: 'الضباب', ic: 'mist',
    deep: { top: '#16232E', mid: '#33505A', low: '#93ABA8', glow: '#E3E8D8', cloud: '#8DA3A6', far: '#4D6D72', near: '#0F2123', base: '#0F2A36', tint: '#115255', tint2: '#2B4B74' },
    light: { top: '#C3D3D3', mid: '#DDE6E2', low: '#F5F5EC', glow: '#FFFFFF', cloud: '#FFFFFF', far: '#AFC3BD', near: '#6E9280', base: '#F3F5F0', tint: '#CFEAE5', tint2: '#DAE7F0' },
    el: 9, az: -60, sx: .02, disc: 0, birds: 0, over: .62, storm: .25, cirrus: .2, cumulus: 0, stars: 0, moonE: 0, rain: 0, snow: 0, snowG: 0, fog: 1, wind: .14, airFar: 1.5, airMid: .62, sat: 1.10, con: .22, expo: 1, skyTint: [.94, 1, 1.08], sound: ['stream', 'birds'] },
  snow:   { en: 'Snow', ar: 'الثلج', ic: 'snow',
    deep: { top: '#131C33', mid: '#33476B', low: '#A9BAD0', glow: '#E6EEFA', cloud: '#8795B4', far: '#6F83A6', near: '#5E7093', base: '#122650', tint: '#244888', tint2: '#384682' },
    light: { top: '#B4C6DA', mid: '#D6E0EA', low: '#F6F6F4', glow: '#FFFFFF', cloud: '#FFFFFF', far: '#C3CFDD', near: '#E6ECF2', base: '#F4F6F8', tint: '#D0E3F7', tint2: '#DEDFF9' },
    el: 12, az: -80, sx: .05, disc: 0, birds: 0, over: .80, storm: .8, cirrus: 0, cumulus: 0, stars: 0, moonE: 0, rain: 0, snow: 1, snowG: 1, fog: .40, wind: .30, airFar: .62, airMid: .24, sat: 1.14, con: .26, expo: 1.0, skyTint: [.88, .99, 1.14], sound: ['wind'] },
};
const IDS = Object.keys(W);

/* ---------- which sky now ---------- */
const min = t => { const m = /^(\d{1,2}):(\d\d)/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : null; };
function byPrayer(d = new Date()) {
  let t = null; try { t = window.JundFeatures?.timesFor?.(d.toLocaleDateString('en-CA')) || null; } catch {}
  const f = min(t?.Fajr) ?? 300, r = min(t?.Sunrise) ?? f + 80, a = min(t?.Asr) ?? 930, m = min(t?.Maghrib) ?? 1080, i = min(t?.Isha) ?? m + 85, n = d.getHours() * 60 + d.getMinutes();
  return n < f - 10 ? 'night' : n < r + 60 ? 'dawn' : n < Math.max(a, m - 75) ? 'day' : n < m + 35 ? 'sunset' : n < i ? 'night' : 'night';
}
const chosen = () => { const v = store.get('sky', 'auto'); return v === 'auto' || W[v] ? v : 'auto'; };
const now = () => chosen() === 'auto' ? byPrayer() : chosen();
const on = () => store.get('skyOn', true) !== false && /^mustatar/.test(store.get('theme', 'mustatar'));
// a night or a thunderstorm chosen by hand dresses the app for the night too, so every word stays clear on it
const wantsNight = () => on() && chosen() !== 'auto' && !!W[chosen()].dark;

/* ---------- the drawing (nature.js) ---------- */
const N = window.JundNature;
const NUM = ['el', 'az', 'sx', 'disc', 'birds', 'over', 'storm', 'cirrus', 'cumulus', 'stars', 'moonE', 'rain', 'snow', 'snowG', 'fog', 'wind', 'airFar', 'airMid', 'sat', 'con', 'expo'], COL = ['base', 'tint', 'tint2'];
const isLight = () => root.dataset.theme === 'light' && !inside;   // inside the place the moving colour is always the deep one
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
function target(id, at = new Date()) {
  const w = W[id], c = isLight() ? w.light : w.deep, o = {}; NUM.forEach(k => o[k] = w[k]); o.skyTint = [...w.skyTint]; COL.forEach(k => o[k] = hex(c[k])); o.light = isLight() ? 1 : 0;
  if (chosen() === 'auto' && id === byPrayer(at)) {   // the real sun over the person's city, minute by minute
    const e = heaven(at).sun.el; if (id !== 'day' || e < 40) o.el = clamp(e, -20, 60); o.az = -140 * ease(9, 30, o.el); o.disc = ease(-1.2, .2, o.el) * (1 - ease(12, 20, o.el)); if (o.el > 12) o.fog = Math.min(o.fog, .2); }
  return o;
}
/* the sky over the person's city: the sun, the moon, and how the stars are turned at this minute */
const place = () => { const p = store.get('prayerPlace', null); return p && Number.isFinite(+p.lat) ? [+p.lat, +p.lon] : [21.4225, 39.8262]; };
let hv = null, hvAt = 0, turned = null;
function heaven(d = new Date()) { if (!hv || Math.abs(d - hvAt) > 20000) { hv = N.heavens(d, ...place()); hvAt = +d; turned = null; } return hv; }
const GAL = [[-.0548755604, -.8734370902, -.4838350155], [.4941094279, -.4448296300, .7469822445], [-.8676661490, -.1980763734, .4559837762]];
function stars() {   // we look to the south (to the north from the southern half of the earth), where the stars climb highest
  const own = chosen() !== 'auto', key = own ? 'own' : 'now', [la] = place(); if (!own) heaven(); if (turned?.key === key) return turned;
  // a night chosen by hand is a summer night with the Milky Way over the lake; by itself it is tonight's sky
  const h = own ? N.heavens(new Date('2026-07-16T19:10:00Z'), 24, 39.8) : hv, s = own || la >= 0 ? -1 : 1, M = [h.E[0].map(v => v * s), h.E[2], h.E[1].map(v => v * s)];
  const eye = []; for (let c = 0; c < 3; c++) for (let q = 0; q < 3; q++) eye.push(M[q][c]); const gal = []; for (let c = 0; c < 3; c++) for (let q = 0; q < 3; q++) gal.push(GAL[q].reduce((a, v, i) => a + v * M[c][i], 0));
  const m = h.moon, az = (m.az - (s < 0 ? 180 : 0)) * Math.PI / 180, me = m.el * Math.PI / 180, z = Math.cos(me) * Math.cos(az), px = Math.cos(me) * Math.sin(az) / z * N.F / WIDE, py = Math.sin(me) / z * N.F / WIDE, up = !own && m.el > 1.5 && h.phase > .58;   // only a moon that is more than half full is drawn
  return turned = { key, eye, gal, moonE: up ? h.phase * h.phase * ease(0, 24, m.el) : 0, moon: [px, py, .0135], moonOn: up && z > .2 && Math.abs(px) < .6 && py < .8 ? 1 : 0, moonL: [Math.sin(Math.acos(1 - 2 * h.phase)) * (((m.az - h.sun.az + 540) % 360) - 180 < 0 ? -1 : 1) * -1, 2 * h.phase - 1] };
}
const WIDE = 2.3;   // the night sky is seen a little wider than the land, as in a wide photograph
let cv, dead = false, cur = null, from = null, to = null, tt = 1, view = { hor: .235, zoom: .62, veil: 1, fa: .12, fb: .33 }, goal = { ...view }, T0 = Math.random() * 400, last = 0, acc = 0, raf = 0, flash = 0, flashes = [], seed = 1, bx = 0, scale = Math.min(1, (store.get('skyScale', 1) || 1) * 1.25), slow = 0, inside = false, umb = 0, shown = 0, meIn = 1;
const VK = ['hor', 'zoom', 'veil', 'fa', 'fb'];
let broken = false;   // this phone cannot draw the place: not tried again until the app is opened anew
function make() {
  if (cv) return true; if (broken) return false;
  cv = document.createElement('canvas'); cv.id = 'sky'; cv.setAttribute('aria-hidden', 'true'); document.body.prepend(cv);
  try { if (!N?.start(cv, fromPhone)) { dead = true; return false; } } catch (e) { console.warn(e.message); N.stop(); dead = true; return false; }
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); stop(); dead = true; cv.style.opacity = 0; });
  cv.addEventListener('webglcontextrestored', () => { try { N.build(); dead = false; shown = 0; cv.style.opacity = ''; bring(); go(); } catch {} });
  bring(); return true;
}
// the pictures of the place: once from the internet, then from the phone. Without them the soft colour stays
let again = 0; function bring() { if (!cv || dead || testing) return; N.load().then(() => { if (stillOnly()) shown = 1; go(); }).catch(e => { if (/^nature:/.test(e?.message)) { console.warn(e.message); broken = true; stop(); N.stop(); cv?.remove(); cv = null; root.removeAttribute('data-sky'); delete root.dataset.hero; return; } if (e?.message === 'gone') return; clearTimeout(again); again = setTimeout(bring, 30000); }); }
addEventListener('online', () => bring());
function size() {
  const w = innerWidth, h = H(), wet = cur && (cur.rain > .02 || cur.snow > .02 || flash > .01), d = devicePixelRatio || 1, k = (view.veil > .98 && goal.veil > .98) || !N.ready ? (wet ? .6 : .16) : Math.max(.5, Math.min(d, inside || arriving ? 1.75 : 1.5) * scale);   // only the soft colour: a tiny picture is enough
  const W_ = Math.max(48, Math.round(w * k)), H_ = Math.max(80, Math.round(h * k)); if (cv.width !== W_ || cv.height !== H_) { cv.width = W_; cv.height = H_; }
}
// the height of the screen: kept until the screen changes, because asking for it each time makes the phone lay the whole page out again
let tall = 0; addEventListener('resize', () => { tall = 0; }, true);
const H = () => tall ||= Math.max(innerHeight, root.clientHeight);
function paint(t) {
  size(); const c = cur, s = stars(), a = innerWidth / H(), z = Math.max(view.zoom, a / 1.66), auto = chosen() === 'auto', me = someone();
  N.paint({ ...c, T: t % 7200, hor: Math.max(.02, view.hor), zoom: z * (1 + .006 * Math.sin(t * .11)), veil: view.veil, fadeA: view.fa, fadeB: view.fb, shown, cam: cam.now, flash, seed, boltX: bx * Math.min(.5, a / z * .5), umb, who: seen, again: () => { if (stillOnly()) go(); }, me: me || meIn > .02, meShow: meIn * (umb > 0 && umb < 1 ? clamp(Math.abs(umb - .5) * 4) : 1), sy: Math.tan(c.el * Math.PI / 180) * N.F, wide: WIDE, toEye: s.eye, toGal: s.gal, moonE: c.stars ? Math.max(auto ? s.moonE : c.moonE, .10) : 0, moonOn: auto ? s.moonOn * c.stars : 0, moonP: s.moon, moonL: s.moonL, cShift: .52, gradeC: [1, 1, 1], lift: 0 });
  // words that stand straight on the sky (the top of Today) are light on a dark sky and dark on a bright one
  const dark = view.veil < .9 ? (N.ready ? (N.light.E && skyDark() ? 'dark' : 'bright') : 'plain') : ''; if (root.dataset.hero !== dark) root.dataset.hero = dark;
}
const skyDark = () => { const c = cur; return c.el < -3.2 || (c.over > .5 && c.expo < .6); };

/* ---------- the camera: the finger and the tilt of the phone move it a little ---------- */
const cam = { now: [0, 0], to: [0, 0], tilt: [0, 0], base: null, drag: null };
addEventListener('deviceorientation', e => { if (e.gamma == null || view.veil > .9 || stillOnly()) return; const g = clamp(e.gamma, -60, 60), b = clamp(e.beta, -80, 80); cam.base = cam.base ? [lerp(cam.base[0], g, .012), lerp(cam.base[1], b, .012)] : [g, b]; cam.tilt = [clamp((g - cam.base[0]) / 22, -1, 1), clamp((b - cam.base[1]) / 26, -1, 1)]; }, { passive: true });
function moveCam(dt, t) {
  const big = inside ? 1 : .55, x = (cam.to[0] - cam.tilt[0] + .36 * Math.sin(t * .13)) * .070 * big, y = (cam.to[1] + cam.tilt[1] * .5 + .15 * Math.sin(t * .17 + 1)) * .016 * big, e = 1 - Math.exp(-dt * 3.2);
  cam.now = [lerp(cam.now[0], x, e), lerp(cam.now[1], y, e)]; if (!cam.drag) { const b = Math.exp(-dt * .55); cam.to = [cam.to[0] * b, cam.to[1] * b]; }
}

/* ---------- time passes ---------- */
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let lowBattery = false, hold = false; try { navigator.getBattery?.().then(b => { const f = () => { lowBattery = !b.charging && b.level <= .15; go(); }; b.addEventListener('levelchange', f); b.addEventListener('chargingchange', f); f(); }).catch(() => {}); } catch {}
const testing = navigator.webdriver && !/[?&]sky=1/.test(location.search);   // the automatic tests get still pictures, so they stay quick
const stillOnly = () => calm.matches || lowBattery || testing || store.get('skyStill', false) === true;
const stop = () => { cancelAnimationFrame(raf); raf = 0; };
function go() { if (dead || !cv || !on() || document.hidden || document.querySelector('.wl')) return stop(); /* the welcome of a new person covers it: nothing moves behind */ if (stillOnly()) { stop(); view = { ...goal }; if (to) cur = to; tt = 1; umb = cur.rain > .2 ? 1 : 0; seen = who(); meIn = someone() ? 1 : 0; if (N.ready) shown = 1; paint(40); return; } if (!raf) { last = 0; raf = requestAnimationFrame(step); } }
let nextFlash = 0;
function step(ts) {
  raf = requestAnimationFrame(step);
  if (!last) last = ts; const wet = cur.rain > .02 || cur.snow > .02, busy = tt < 1 || Math.abs(view.veil - goal.veil) > .004 || Math.abs(view.hor - goal.hor) > .0006 || flash > .01 || (N.ready && shown < 1) || cam.drag;
  const fps = busy ? 60 : inside ? 30 : view.veil > .98 ? (wet ? 24 : 8) : wet ? 28 : 22, gap = ts - last; if (gap < 1000 / fps - 3) return;
  last = ts; const dt = Math.min(.1, gap / 1000); acc += dt;
  // a phone that cannot keep up gets a smaller picture, never a slow app
  if (gap > 1000 / fps + 26) { slow += gap > 2200 / fps + 20 ? 3 : 1; if (slow > 40 && scale > .4) { scale *= .8; slow = 0; store.set('skyScale', scale); } } else if (slow > 0) slow -= .5;
  const e = 1 - Math.exp(-dt * (moving > 0 ? 1.7 : 4)); if (moving > 0) moving -= dt; for (const k of VK) view[k] = Math.abs(goal[k] - view[k]) < .0004 ? goal[k] : lerp(view[k], goal[k], e);
  if (tt < 1) { tt = Math.min(1, tt + dt / 2.6); const q = tt * tt * (3 - 2 * tt), o = {}; NUM.concat('light').forEach(k => o[k] = lerp(from[k], to[k], q)); COL.concat('skyTint').forEach(k => o[k] = from[k].map((v, i) => lerp(v, to[k][i], q))); cur = o; }
  if (N.ready && shown < 1) shown = Math.min(1, shown + dt / 1.1); moveCam(dt, acc); meIn += ((someone() && seen === who() ? 1 : 0) - meIn) * (1 - Math.exp(-dt * 5)); if (seen !== who() && meIn < .06) seen = who();   // one goes, then the other comes
  umb += ((cur.rain > .2 ? 1 : 0) - umb) * (1 - Math.exp(-dt * 3.2)); if (umb < .004) umb = 0;
  // lightning: two soft beats, at the most once in five seconds (never more than three flashes in a second); the thunder comes after
  if (wId === 'storm' && tt >= 1) { if (!nextFlash) nextFlash = acc + 2.5 + Math.random() * 4; if (acc > nextFlash) { nextFlash = acc + 6 + Math.random() * 11; seed = 1 + Math.random() * 90; bx = -.8 + Math.random() * 1.6; flashes = [[acc, .55 + Math.random() * .4], [acc + .16 + Math.random() * .1, .4 + Math.random() * .55]]; const far = Math.random(); setTimeout(() => Snd.thunder(1 - far * .6), 350 + far * 2300); } }
  flash = flashes.reduce((m, [a, p]) => acc < a ? m : Math.max(m, p * Math.exp(-(acc - a) * 5.2)), 0); if (flash < .006) { flash = 0; if (flashes.length && acc > flashes.at(-1)[0] + 2) flashes = []; }
  paint(T0 + acc);
}
let moving = 0, wId = '', arriving = false;
/* opening the app: the first picture (the mark, the name, the verse) clears, and the real sky of this hour is behind it;
   then the camera comes down to Today and the app rises into its place */
function arrive() {
  const intro = document.getElementById('intro'); if (!intro || /\b(out|quick)\b/.test(intro.className) || !on() || testing) return;
  arriving = true; document.body.classList.add('sky-arrive'); intro.classList.add('sky'); requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => intro.classList.add('clear'))));
  const land = () => { if (!arriving) return; arriving = false; document.body.classList.remove('sky-arrive'); document.body.classList.add('sky-landed'); setTimeout(() => document.body.classList.remove('sky-landed'), 1500); if (cv) { aim(true); go(); } };
  addEventListener('mustatar-open', land, { once: true }); setTimeout(land, 5200);
}
// where the camera stands: Today's window, a chat, another page, or inside the place
function aim(slowly) {
  const h = H(), home = document.body.dataset.screen === 'assistant' && !document.body.classList.contains('as-talking'), y = home ? Math.min(400, scrollY || 0) : 0;
  goal = arriving ? { hor: .66, zoom: 1.22, veil: 0, fa: .5, fb: .9 } : inside ? { hor: .565, zoom: 1.18, veil: 0, fa: .17, fb: .43 } : home ? { hor: (132 + room() + safeTop() - y * .55) / h, zoom: 500 / h, veil: Math.min(1, Math.max(0, (y - 40) / 190)), fa: .125 + room() / h, fb: .30 + room() / h } : { hor: (120 + safeTop()) / h, zoom: 470 / h, veil: 1, fa: .125, fb: .30 };
  if (slowly) moving = 2.2;
}
// the clock over Today's window (on until the person turns it off there) needs a little more sky
const timed = () => store.get('skyHomeClock', true) !== false, room = () => timed() ? 58 : 0;
let st_ = null; const safeTop = () => st_ ??= parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sat')) || 0;
/* who stands there: the man in the thobe and the shawl, the one of Inetaf in his winter coat, a plain thobe, or nobody */
const PEOPLE = { shawl: ['Thobe and shawl', 'ثوب ورداء'], coat: ['Winter coat', 'معطف شتوي'], thobe: ['Thobe', 'ثوب'] };
const who = () => { const w = store.get('skyWho', 'shawl'); return PEOPLE[w] ? w : 'shawl'; }, someone = () => store.get('skyMe', true) !== false; let seen = who();
// the page is told the colour of the sky at this hour: --sky-now is what is really seen (the same mix as in the drawing), so the bars at the top and the foot melt into it
function tellColour(id) {
  const c = isLight() ? W[id].light : W[id].deep, rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), [a, b, d] = [c.base, c.tint, c.tint2].map(rgb);
  root.style.setProperty('--sky-base', W[id].deep.base); root.style.setProperty('--sky-now', `rgb(${a.map((x, i) => Math.round(x * .55 + b[i] * .3 + d[i] * .15)).join(' ')})`);
}
function sync(slowly = false) {
  const yes = on(); root.toggleAttribute('data-sky', yes && !dead);
  if (!yes) { stop(); N?.stop(); cv?.remove(); cv = null; dead = false; shown = 0; delete root.dataset.hero; $('#sky-win')?.remove(); Snd.off(); return; }
  if (!cv && !make()) { root.removeAttribute('data-sky'); cv?.remove(); cv = null; dead = false; return; }
  turned = null; const id = now(), t = target(id); if (!cur) { cur = t; to = t; from = t; tt = 1; aim(); view = { ...goal }; umb = t.rain > .2 ? 1 : 0; }
  else if (wId !== id || to.light !== t.light || Math.abs(to.el - t.el) > 1.5) { from = cur; to = t; tt = 0; nextFlash = 0; }
  else if (tt >= 1 && chosen() === 'auto') cur = to = t;   // the minutes pass: the sun has moved a little
  if (wId !== id) { wId = id; Snd.follow(); } tellColour(id);
  hero(); aim(slowly); go();
}

/* ---------- the sounds: recorded in real nature (snd/, see docs/licences.md), each a seamless loop ---------- */
const MIX = { dawn: { birds: 1, stream: .5 }, day: { birds: .8, wind: .5 }, sunset: { stream: .8, wind: .35 }, night: { night: 1, stream: .3 }, rain: { rain: 1 }, storm: { rain: .9, wind: .8, thunder: 1 }, mist: { stream: .8, birds: .35 }, snow: { wind: 1 } };
const SOUNDS = { rain: ['Rain', 'المطر'], thunder: ['Thunder', 'الرعد'], wind: ['Wind', 'الريح'], birds: ['Birds', 'الطيور'], stream: ['Water', 'خرير الماء'], night: ['Night insects', 'حشرات الليل'] };
// what the person set for this weather stands over what it had (skyMix: { night: { night: .4, 'own:ab12': .8 } })
const mixOf = id => { const m = { ...MIX[id], ...((store.get('skyMix', {}) || {})[id] || {}) }, mine = owns(); for (const k in m) if (!(m[k] > .01) || (k.startsWith('own:') && !mine.some(o => 'own:' + o.id === k))) delete m[k]; return m; };
const setMix = (id, n, v) => { const all = store.get('skyMix', {}) || {}; if (n == null) delete all[id]; else all[id] = { ...all[id], [n]: Math.round(v * 100) / 100 }; store.set('skyMix', all); };
/* sounds of the person's own: the file stays on this phone, in a box of its own */
const owns = () => store.get('skyOwn', []) || [], OWN_MAX = 10, OWN_MB = 60;
const Own = {
  db: null, urls: {},
  open() { return this.db ||= new Promise((yes, no) => { const r = indexedDB.open('mustatar-snd', 1); r.onupgradeneeded = () => r.result.createObjectStore('own', { keyPath: 'id' }); r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); }).catch(e => { this.db = null; throw e; }); },
  async run(mode, f) { const d = await this.open(); return new Promise((yes, no) => { const t = d.transaction('own', mode), r = f(t.objectStore('own')); t.oncomplete = () => yes(r.result); t.onerror = t.onabort = () => no(t.error); }); },
  async url(id) { return this.urls[id] ||= URL.createObjectURL((await this.run('readonly', s => s.get(id))).blob); },
  async add(file) {   // → the new sound, or an honest reason why not
    if (owns().length >= OWN_MAX) throw L(`Ten sounds at the most. Remove one first.`, 'عشرة أصوات على الأكثر. احذف واحدًا أولًا.');
    if (file.size > OWN_MB * 1048576) throw L(`This file is too big (${OWN_MB} MB at the most).`, `هذا الملف كبير جدًا (${arNum(OWN_MB)} ميغابايت على الأكثر).`);
    const url = URL.createObjectURL(file), good = await new Promise(r => { const a = document.createElement('audio'); a.onloadedmetadata = () => r(a.duration > .3); a.onerror = () => r(false); setTimeout(() => r(false), 12000); a.src = url; });
    if (!good) { URL.revokeObjectURL(url); throw L('This phone cannot play this file. Choose a sound file (MP3, M4A, WAV…).', 'لا يستطيع هذا الجوال تشغيل هذا الملف. اختر ملف صوت (MP3 أو M4A أو WAV).'); }
    const o = { id: Math.random().toString(36).slice(2, 9), name: (file.name || '').replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_]+/g, ' ').trim().slice(0, 40) || L('My sound', 'صوتي') };
    try { await this.run('readwrite', s => s.put({ ...o, blob: file, at: Date.now() })); } catch { URL.revokeObjectURL(url); throw L('There is no room on the phone for this sound.', 'لا توجد مساحة في الجوال لهذا الصوت.'); }
    this.urls[o.id] = url; store.set('skyOwn', [...owns(), o]); return o;
  },
  async remove(id) { store.set('skyOwn', owns().filter(o => o.id !== id)); if (this.urls[id]) { URL.revokeObjectURL(this.urls[id]); delete this.urls[id]; } await this.run('readwrite', s => s.delete(id)).catch(() => {}); },
};
const arNum = v => A() ? String(v).replace(/\d/g, x => '٠١٢٣٤٥٦٧٨٩'[x]) : String(v);
// a sound that was played once is kept on the phone, so it plays with no internet too
async function fromPhone(url) {
  let box = null; try { box = await caches.open('mustatar-snd-1'); const kept = await box.match(url); if (kept) return kept; } catch {}
  const r = await fetch(url, { signal: AbortSignal.timeout(60000) }); if (!r.ok || r.status !== 200) throw new Error('sound');
  try { await box?.put(url, r.clone()); } catch {} return r;
}
const Snd = {
  ac: null, out: null, on: false, buf: {}, live: {}, hushed: 0, roll: 0,
  async load(n) { return this.buf[n] ||= fromPhone(`snd/${n}.mp3`).then(r => r.arrayBuffer()).then(b => this.ac.decodeAudioData(b)).catch(e => { delete this.buf[n]; throw e; }); },
  async play() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    if (!this.ac) { this.ac = new AC({ latencyHint: 'playback' }); this.out = this.ac.createGain(); this.out.gain.value = 0; this.out.connect(this.ac.destination); }
    try { await this.ac.resume(); } catch {}
    this.on = true; this.level(); label(); try { await this.follow(); } catch { this.off(); window.JundCal?.toast?.(L('The sound needs the internet the first time.', 'يحتاج الصوت إلى الإنترنت في المرة الأولى.')); return false; }
    return true;
  },
  level() { if (this.ac) this.out.gain.setTargetAtTime(this.on && !this.hushed && !(document.hidden && !focusing()) ? vol() * 2.2 : 0, this.ac.currentTime, .35); },
  async follow() {
    if (!this.on || !this.ac) return; const want = mixOf(wId), t = () => this.ac.currentTime; clearTimeout(this.roll); if (want.thunder && wId !== 'storm') this.later(4000); delete want.thunder;
    for (const [n, x] of Object.entries(this.live)) if (!want[n]) { x.g.gain.setTargetAtTime(0, t(), .7); setTimeout(() => { try { x.s.stop(); } catch {} }, 3600); delete this.live[n]; }
    await Promise.all(Object.entries(want).map(async ([n, v]) => { if (this.live[n]) { this.live[n].g.gain.setTargetAtTime(v, t(), .7); return; }
      if (n.startsWith('own:')) return this.mine(n, v);
      const slot = this.live[n] = { g: this.ac.createGain(), s: this.ac.createBufferSource() }; slot.g.gain.value = 0; slot.g.connect(this.out);
      try { const b = await this.load(n); if (this.live[n] !== slot) return; slot.s.buffer = b; slot.s.loop = true; slot.s.loopStart = .2; slot.s.loopEnd = b.duration - .22; slot.s.connect(slot.g); slot.s.start(0, .2 + Math.random() * Math.max(0, b.duration - 1)); slot.g.gain.setTargetAtTime(v, t(), .9); } catch (e) { delete this.live[n]; throw e; } }));
  },
  // a sound of the person's own goes round and round from its file (it may be an hour long: never opened whole in memory)
  async mine(n, v) {
    const el = document.createElement('audio'), slot = this.live[n] = { g: this.ac.createGain(), s: { stop() { el.pause(); el.removeAttribute('src'); } } }; slot.g.gain.value = 0; slot.g.connect(this.out);
    try { el.src = await Own.url(n.slice(4)); if (this.live[n] !== slot) return; el.loop = true; el.__sky = 2; this.ac.createMediaElementSource(el).connect(slot.g); await el.play(); slot.g.gain.setTargetAtTime(v, this.ac.currentTime, .9); }
    catch { if (this.live[n] === slot) delete this.live[n]; window.JundCal?.toast?.(L('Your sound could not be played. Add it again.', 'تعذّر تشغيل صوتك. أضفه من جديد.')); }
  },
  later(ms) { clearTimeout(this.roll); this.roll = setTimeout(() => { if (!this.on || !mixOf(wId).thunder) return; if (!document.hidden || focusing()) this.thunder(.15 + Math.random() * .7); this.later(14000 + Math.random() * 26000); }, ms); },
  async thunder(near = 1) {
    const loud = mixOf(wId).thunder || 0; if (!this.on || !this.ac || this.hushed || !loud) return; try { const b = await this.load('thunder' + (1 + Math.floor(Math.random() * 3))), s = this.ac.createBufferSource(), g = this.ac.createGain(), f = this.ac.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = 260 + near * 2600; g.gain.value = (.30 + .55 * near) * loud; s.playbackRate.value = .86 + Math.random() * .22; s.buffer = b; s.connect(f).connect(g).connect(this.out); s.start(); } catch {} },
  off() { this.on = false; clearTimeout(this.roll); if (this.ac) { this.level(); const ac = this.ac; setTimeout(() => { if (!this.on) { for (const x of Object.values(this.live)) try { x.s.stop(); } catch {} this.live = {}; ac.suspend?.(); } }, 1500); } label(); },
  // a recording, a voice, the Quran: the weather goes quiet by itself and comes back after
  hush(yes) { this.hushed = Math.max(0, this.hushed + (yes ? 1 : -1)); this.level(); },
};
const vol = () => Math.min(1, Math.max(0, Number(store.get('skyVol', .55))));
const focusing = () => (store.get('timers', []) || []).some(x => x.end > Date.now());
try {
  const P = HTMLMediaElement.prototype, play = P.play;
  P.play = function () { if (!this.muted && !this.__sky) { this.__sky = 1; Snd.hush(true); const back = () => { if (this.__sky) { this.__sky = 0; Snd.hush(false); } }; for (const e of ['pause', 'ended', 'error', 'emptied']) this.addEventListener(e, back, { once: true }); } return play.apply(this, arguments); };
  const M = navigator.mediaDevices, gum = M?.getUserMedia; if (gum) M.getUserMedia = async function (c) { const s = await gum.call(M, c); if (c?.audio) { Snd.hush(true); const tr = s.getAudioTracks(); let back = () => { back = () => {}; Snd.hush(false); }; tr.forEach(t => { const stopT = t.stop.bind(t); t.stop = () => { stopT(); back(); }; t.addEventListener('ended', () => back()); }); } return s; };
} catch {}

/* ---------- on Today: the window, with the name of the weather and its sound ---------- */
const IC = { dawn: '<path d="M4 18h16M7 18a5 5 0 0 1 10 0M12 5v4M5.5 10.5L8 13M18.5 10.5L16 13"/>', day: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2.500M12 18.5V21M3 12h2.500M18.5 12H21M5.600 5.600l1.800 1.800M16.600 16.600l1.800 1.800M18.400 5.600l-1.800 1.800M7.400 16.600l-1.800 1.800"/>', sunset: '<path d="M4 18h16M7 18a5 5 0 0 1 10 0M12 9V4M9.500 6.500L12 9l2.500-2.5"/>', night: '<path d="M12 4l1.500 4.500L18 10l-4.500 1.500L12 16l-1.500-4.500L6 10l4.500-1.500zM18.5 15.500l.6 1.900 1.900.6-1.900.6-.6 1.900-.6-1.900-1.900-.6 1.900-.6z"/>',
  rain: '<path d="M7 15a4 4 0 0 1 .5-8 5 5 0 0 1 9.500 1.500A3.300 3.300 0 0 1 17 15zM8.500 18l-.8 2M12.500 18l-.8 2M16.500 18l-.8 2"/>', storm: '<path d="M7 14a4 4 0 0 1 .5-8 5 5 0 0 1 9.500 1.500A3.300 3.300 0 0 1 17 14M12.500 11l-2.500 4.500h3.500L11 20"/>', mist: '<path d="M4 9h11M7 13h13M4 17h10M18 9h2M17.500 17H20"/>', snow: '<path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.500 4.500L12 7l2.500-2.500M9.500 19.500L12 17l2.500 2.5"/>', auto: '<circle cx="12" cy="12" r="8"/><path d="M12 7.500V12l3 2"/>' };
const svg = (d, n = 20) => `<svg viewBox="0 0 24 24" width="${n}" height="${n}" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const SOUND = '<path d="M5 10v4h3l4 3.500v-11L8 10zM15.500 9.500a4 4 0 0 1 0 5M18 7.500a7 7 0 0 1 0 9"/>', MUTE = '<path d="M5 10v4h3l4 3.500v-11L8 10zM16 10l4 4M20 10l-4 4"/>';
const SI = { rain: IC.rain, thunder: IC.storm, wind: '<path d="M3 9h11a2.500 2.500 0 1 0-2.500-2.500M3 14h15a2.500 2.500 0 1 1-2.500 2.500M3 19h6"/>', birds: '<path d="M3 13c3-5 6.500-5 9-.5 2.500-4.500 6-4.500 9 .5M8 6.500c1.300-2 2.700-2 4-.3 1.300-1.700 2.700-1.700 4 .3"/>', stream: '<path d="M3 8c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 13c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 18c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/>', night: IC.night, own: '<path d="M4 10v4M8 7v10M12 9.500v5M16 5v14M20 10v4"/>', mixer: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', letters: '<path d="M3 18L8 6l5 12M4.700 14h6.600M20.500 12v6M20.500 15a2.800 2.800 0 1 1-5.600 0 2.800 2.800 0 0 1 5.600 0z"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>' };
const nameOf = id => id === 'auto' ? L('Follow the day', 'مع الوقت') : L(W[id].en, W[id].ar);
function hero() {
  const s = $('#screen-assistant'); if (!s?.querySelector('.as-dock')) return; if (!cv || !W[wId]) { $('#sky-win')?.remove(); return; }
  let b = $('#sky-win'); if (!b) { b = document.createElement('div'); b.id = 'sky-win'; b.setAttribute('data-noi18n', ''); s.prepend(b); }
  const sig = [wId, chosen(), A(), Snd.on, timed(), clockIs(), clockAr()].join(); if (b.dataset.sig === sig) return; b.dataset.sig = sig;
  b.classList.toggle('timed', timed()); b.dataset.clock = clockIs(); b.dataset.num = clockAr() ? 'ar' : 'en';
  b.innerHTML = `<button type="button" class="sw-in" aria-label="${L('Step into the place: weather and sound', 'ادخل المكان: الجو والصوت')}">${timed() ? `<span class="si-clock sw-clock" data-latin dir="ltr" aria-hidden="true"></span>` : ''}<span class="sw-chip">${svg(IC[wId], 17)}<b>${nameOf(wId)}</b></span></button><button type="button" class="sw-snd sw-time" aria-pressed="${timed()}" aria-label="${timed() ? L('Turn off the clock', 'أطفئ الساعة') : L('Show the clock', 'أظهر الساعة')}">${svg(IC.auto + (timed() ? '' : '<path d="M4.500 4.500l15 15"/>'), 18)}</button><button type="button" class="sw-snd sw-vol${Snd.on ? ' on' : ''}" aria-pressed="${Snd.on}" aria-label="${L('Sound of the weather', 'صوت الجو')}">${svg(Snd.on ? SOUND : MUTE, 18)}</button>`;
  $('.sw-in', b).onclick = enter; $('.sw-vol', b).onclick = () => Snd.on ? Snd.off() : Snd.play();
  $('.sw-time', b).onclick = () => { store.set('skyHomeClock', !timed()); hero(); aim(true); go(); $('.sw-time')?.focus({ preventScroll: true }); }; minute();
}
// the clock of the window moves with the minute, and is right again when the app comes back
let minuteT = 0;
function minute() {
  clearTimeout(minuteT); const c = $('#sky-win .sw-clock'); if (!c || document.hidden) return; const d = new Date(); c.innerHTML = face(`${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`);
  minuteT = setTimeout(minute, 60050 - Date.now() % 60000);
}
const label = () => { hero(); if (inside) panel(); };

/* ---------- inside the place: the whole screen, the weathers, the sound, a timer to work by ---------- */
let box = null, idle = 0, clock = 0;
function enter() {
  if (inside || !cv) return; inside = true; document.body.classList.add('sky-inside');
  box = document.createElement('div'); box.id = 'sky-in'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', L('Your place', 'مكانك')); box.setAttribute('data-noi18n', ''); box.dir = A() ? 'rtl' : 'ltr';
  box.innerHTML = `<div class="si-top"><button type="button" class="si-b" id="si-x" aria-label="${L('Back to the app', 'رجوع إلى التطبيق')}">${svg('<path d="M6 6l12 12M18 6L6 18"/>')}</button><div class="si-sp"></div><button type="button" class="si-b" id="si-aa" aria-label="${L('The writing of the clock', 'خط الساعة')}">${svg(SI.letters)}</button><button type="button" class="si-b" id="si-me"></button><button type="button" class="si-b" id="si-snd"></button></div>
    <div class="si-mid" data-latin><div class="si-clock" id="si-clock"></div><div class="si-sub" id="si-sub"></div></div>
    <div class="si-low"><div class="si-work" id="si-work"></div><div class="si-vol" id="si-vol" hidden>${svg(SOUND, 18)}<input type="range" min="0" max="100" aria-label="${L('Volume', 'مستوى الصوت')}"><button type="button" class="si-go" id="si-mix">${svg(SI.mixer, 18)}${L('Sounds', 'الأصوات')}</button></div><div class="si-row" id="si-row" role="radiogroup" aria-label="${L('Weather', 'الجو')}"></div></div>`;
  document.body.append(box); $('#si-x', box).onclick = leave; $('#si-me', box).onclick = people;
  $('#si-snd', box).onclick = () => Snd.on ? Snd.off() : Snd.play(); const v = $('#si-vol input', box); v.value = Math.round(vol() * 100); v.oninput = () => { store.set('skyVol', v.value / 100); Snd.level(); };
  $('#si-row', box).innerHTML = ['auto', ...IDS].map(id => `<button type="button" role="radio" class="si-w" data-w="${id}">${svg(IC[id], 22)}<span>${nameOf(id)}</span></button>`).join('');
  box.querySelectorAll('[data-w]').forEach(b => b.onclick = () => choose(b.dataset.w)); box.addEventListener('pointerdown', wake); $('#si-aa', box).onclick = letters; $('#si-mix', box).onclick = mixer; walk(box); dress(); box.addEventListener('keydown', e => { if (e.key === 'Escape') leave(); });
  panel(); sync(true); wake(); tick(); clock = setInterval(tick, 1000); setTimeout(() => $('#si-x', box)?.focus({ preventScroll: true }), 60);
  $('.si-w.on', box)?.scrollIntoView({ inline: 'center', block: 'nearest' });
}
function leave() { if (!inside) return; if (sheet) return shut(); inside = false; clearInterval(clock); clearTimeout(idle); unlock(); document.body.classList.remove('sky-inside'); const b = box; box = null; b.classList.add('out'); setTimeout(() => b.remove(), 420); sync(true); $('.sw-in')?.focus?.({ preventScroll: true }); }
// after a while of quiet the buttons step back and only the place is left; a touch brings them again
function wake() { if (!box) return; box.classList.remove('quiet'); clearTimeout(idle); if (!navigator.webdriver && !sheet) idle = setTimeout(() => box?.classList.add('quiet'), 7000); }
/* the finger moves the place: near grass more than the far mountains, and it comes back by itself */
function walk(el) {
  el.addEventListener('pointerdown', e => { if (e.target.closest('button, input, .si-row, .si-sheet')) return; cam.drag = [e.pointerId, e.clientX, e.clientY, ...cam.to]; });
  el.addEventListener('pointermove', e => { const d = cam.drag; if (!d || d[0] !== e.pointerId) return; cam.to = [clamp(d[3] + (e.clientX - d[1]) / innerWidth * 2.1, -1, 1), clamp(d[4] - (e.clientY - d[2]) / innerHeight * 3, -1, 1)]; });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(n, () => { cam.drag = null; });
}
/* a sheet over the lower part of the place, so the place itself is still seen (and heard) while choosing */
let sheet = null;
function open(title, note, body) {
  sheet?.remove(); sheet = document.createElement('div'); sheet.className = 'si-sheet'; sheet.setAttribute('role', 'group'); sheet.setAttribute('aria-label', title);
  sheet.innerHTML = `<div class="ss-head"><div><b>${title}</b><small>${note}</small></div><button type="button" class="si-b" data-shut="1" aria-label="${L('Close', 'إغلاق')}">${svg(SI.x)}</button></div>${body}`; box.append(sheet); box.classList.add('with-sheet'); $('[data-shut]', sheet).onclick = shut; wake(); return sheet;
}
function shut() { if (!sheet) return; sheet.remove(); sheet = null; box?.classList.remove('with-sheet'); wake(); }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/* the sounds of this weather: how much of each, and sounds of one's own */
function mixer() {
  if (!box) return; if (!Snd.on) Snd.play(); const id = wId, m = mixOf(id), row = (k, name, ic, mine) => `<div class="ss-row"><span class="ss-n">${svg(ic, 19)}<bdi>${esc(name)}</bdi></span><input type="range" min="0" max="100" value="${Math.round((m[k] || 0) * 100)}" data-snd="${k}" aria-label="${esc(name)}">${mine ? `<button type="button" class="ss-x" data-del="${mine}" aria-label="${L('Remove this sound', 'احذف هذا الصوت')}">${svg(SI.x, 17)}</button>` : ''}</div>`;
  open(L(`Sounds of “${nameOf(id)}”`, `أصوات «${nameOf(id)}»`), L('Every weather keeps its own.', 'لكل جوّ أصواته.'), `<div class="ss-list">${owns().map(o => row('own:' + o.id, o.name, SI.own, o.id)).join('')}${Object.entries(SOUNDS).map(([k, n]) => row(k, L(...n), SI[k])).join('')}</div><div class="ss-foot"><button type="button" class="si-go" id="ss-add">＋ ${L('Add your own sound', 'أضف صوتًا من عندك')}</button><button type="button" class="si-go" id="ss-reset">${L('As it was', 'كما كانت')}</button></div>${owns().length ? `<small class="ss-tip">${L('Your sounds stay on this phone only.', 'أصواتك تبقى في هذا الجوال فقط.')}</small>` : ''}`);
  sheet.querySelectorAll('[data-snd]').forEach(i => i.oninput = () => { setMix(id, i.dataset.snd, i.value / 100); (Snd.on ? Snd.follow() : Snd.play()).catch(() => {}); });
  sheet.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { await Own.remove(b.dataset.del); Snd.follow().catch(() => {}); if (box) mixer(); });
  $('#ss-reset', sheet).onclick = () => { setMix(id); Snd.follow().catch(() => {}); mixer(); };
  $('#ss-add', sheet).onclick = () => { const f = document.createElement('input'); f.type = 'file'; f.accept = 'audio/*,.mp3,.m4a,.aac,.ogg,.opus,.wav,.flac'; f.id = 'sky-file'; f.hidden = true; $('#sky-file')?.remove(); document.body.append(f); f.onchange = async () => { const x = f.files[0]; f.remove(); if (!x) return; try { const o = await Own.add(x); setMix(id, 'own:' + o.id, .8); await (Snd.on ? Snd.follow() : Snd.play()); if (box) mixer(); } catch (e) { window.JundSay ? window.JundSay(typeof e === 'string' ? e : L('The sound could not be added.', 'تعذّرت إضافة الصوت.')) : 0; } }; f.click(); };
}
/* the writing of the clock and of the day under it (letters in vendor/fonts/clock-*, fetched when first used) */
const CLOCKS = { thin: ['Thin', 'رفيع'], strong: ['Strong', 'عريض'], classic: ['Classic', 'كلاسيكي'], round: ['Round', 'دائري'], hand: ['By hand', 'بخط اليد'], tall: ['Tall', 'كوفي'] };
const clockIs = () => { const c = store.get('skyClock', 'thin'); return CLOCKS[c] ? c : 'thin'; };
// the clock and the day under it may be written in Arabic or in English, whatever the language of the app
const clockAr = () => { const l = store.get('skyClockLang', null); return l === 'ar' || (l !== 'en' && A()); }, clockNum = v => clockAr() ? String(v).replace(/\d/g, x => '٠١٢٣٤٥٦٧٨٩'[x]) : String(v);
// the two dots stand a little apart, or in some writings they touch the Arabic zero (١:٠٨)
const face = t => clockNum(t).replace(':', '<i>:</i>');
const dress = () => { if (box) { box.dataset.clock = clockIs(); box.dataset.num = clockAr() ? 'ar' : 'en'; $('.si-mid', box).dir = clockAr() ? 'rtl' : 'ltr'; $('.si-mid', box).lang = clockAr() ? 'ar' : 'en'; } };
function letters() {
  if (!box) return; const d = new Date(), t = face(`${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`);
  open(L('The writing of the clock', 'خط الساعة'), L('It changes at once.', 'يتغيّر في الحال.'), `<div class="ss-lang" data-latin role="radiogroup" aria-label="${L('Language of the clock', 'لغة الساعة')}">${[['ar', '١٢:٣٠', 'العربية'], ['en', '12:30', 'English']].map(([k, n, w]) => `<button type="button" role="radio" class="ss-l${(k === 'ar') === clockAr() ? ' on' : ''}" aria-checked="${(k === 'ar') === clockAr()}" data-lang="${k}"><b>${n}</b> ${w}</button>`).join('')}</div><div class="ss-clocks" data-latin role="radiogroup">${Object.entries(CLOCKS).map(([k, n]) => `<button type="button" role="radio" class="ss-c${k === clockIs() ? ' on' : ''}" aria-checked="${k === clockIs()}" data-clock="${k}"><span class="si-clock">${t}</span><small>${L(...n)}</small></button>`).join('')}</div>`);
  sheet.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => { store.set('skyClockLang', b.dataset.lang); dress(); tick(); letters(); $(`[data-lang="${b.dataset.lang}"]`, sheet)?.focus({ preventScroll: true }); });
  sheet.querySelectorAll('.ss-c').forEach(b => b.onclick = () => { store.set('skyClock', b.dataset.clock); dress(); sheet.querySelectorAll('.ss-c').forEach(x => { const y = x === b; x.classList.toggle('on', y); x.setAttribute('aria-checked', y); }); });
}
/* who stands in the place */
function people() {
  if (!box) return; const is = someone() ? who() : 'none';
  open(L('Who stands here?', 'من يقف هنا؟'), L('Always seen from behind, never a face.', 'يُرى من الخلف دائمًا، بلا وجه.'), `<div class="ss-people" role="radiogroup">${[...Object.entries(PEOPLE), ['none', ['No one', 'لا أحد']]].map(([k, n]) => `<button type="button" role="radio" class="ss-c${k === is ? ' on' : ''}" aria-checked="${k === is}" data-who="${k}">${k === 'none' ? svg('<circle cx="12" cy="7" r="3"/><path d="M6.500 20v-3a5.500 5.500 0 0 1 11 0v3M4 4l16 16"/>', 34) : `<img src="nat/who-${k}.webp" alt="" width="66" height="132" decoding="async">`}<small>${L(...n)}</small></button>`).join('')}</div>`);
  sheet.querySelectorAll('[data-who]').forEach(b => b.onclick = () => { const k = b.dataset.who; store.set('skyMe', k !== 'none'); if (k !== 'none') store.set('skyWho', k); panel(); if (stillOnly()) go(); sheet.querySelectorAll('[data-who]').forEach(x => { const y = x === b; x.classList.toggle('on', y); x.setAttribute('aria-checked', y); }); });
}
let lock = null; const unlock = () => { lock?.release?.().catch(() => {}); lock = null; };
function panel() {
  if (!box) return; const me = someone(), s = $('#si-snd', box), m = $('#si-me', box);
  s.innerHTML = svg(Snd.on ? SOUND : MUTE); s.setAttribute('aria-pressed', Snd.on); s.setAttribute('aria-label', L('Sound', 'الصوت')); s.classList.toggle('on', Snd.on); $('#si-vol', box).hidden = !Snd.on;
  m.innerHTML = svg('<circle cx="12" cy="7" r="3"/><path d="M6.500 20v-3a5.500 5.500 0 0 1 11 0v3"/>' + (me ? '' : '<path d="M4 4l16 16"/>')); m.setAttribute('aria-label', L('Who stands here?', 'من يقف هنا؟')); m.classList.toggle('on', me);
  box.querySelectorAll('[data-w]').forEach(b => { const y = b.dataset.w === chosen(); b.classList.toggle('on', y); b.setAttribute('aria-checked', y); });
}
function tick() {
  if (!box) return; const run = (store.get('timers', []) || []).filter(x => x.end > Date.now()).sort((a, b) => a.end - b.end)[0], c = $('#si-clock', box), d = new Date(), arN = arNum, num = clockNum, two = n => String(n).padStart(2, '0');
  if (run) { const l = Math.max(0, Math.round((run.end - Date.now()) / 1000)); c.innerHTML = face(`${two(Math.floor(l / 60))}:${two(l % 60)}`); $('#si-sub', box).textContent = !run.label || /^(Focus|تركيز)$/.test(run.label) ? (clockAr() ? 'تركيز' : 'Focus') : run.label; if (!lock && navigator.wakeLock && !document.hidden) navigator.wakeLock.request('screen').then(x => lock = x).catch(() => {}); }
  else { unlock(); c.innerHTML = face(`${d.getHours() % 12 || 12}:${two(d.getMinutes())}`); const F = window.JundFeatures; let h = ''; try { const p = F.hijriParts(d); h = ' · ' + (clockAr() ? `${num(p.d)} ${['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'][p.m - 1]}` : F.hijri(d).replace(/ \d{4} AH$/, '')); } catch {} $('#si-sub', box).textContent = d.toLocaleDateString(clockAr() ? 'ar-SA-u-ca-gregory-nu-arab' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) + h; }
  const w = $('#si-work', box), sig = run ? 'r' + run.id : 'n' + A(); if (w.dataset.sig !== sig) { w.dataset.sig = sig;
    w.innerHTML = run ? `<button type="button" class="si-go" data-stop="1">${L('Stop the timer', 'أوقف المؤقت')}</button>` : `<span>${L('Work here for', 'اعمل هنا')}</span>${[15, 25, 50].map(n => `<button type="button" class="si-go" data-min="${n}">${arN(n)} ${L('min', 'د')}</button>`).join('')}`;
    w.querySelectorAll('[data-min]').forEach(b => b.onclick = () => { window.JundCount?.startTimer(+b.dataset.min, L('Focus', 'تركيز')); tick(); }); const x = w.querySelector('[data-stop]'); if (x) x.onclick = () => { window.JundCount?.stop(run.id); tick(); }; }
}
function choose(id, sound) {
  if (id !== 'auto' && !W[id]) return ''; if (store.get('skyOn', true) === false) store.set('skyOn', true); if (!/^mustatar/.test(store.get('theme', 'mustatar'))) store.set('theme', 'mustatar');
  shut(); store.set('sky', id); window.JundApplyTheme?.(); sync(); panel(); if (sound === true) Snd.play(); else if (sound === false) Snd.off(); return nameOf(id);
}

/* ---------- Settings → theme: on or off, still or moving, and the door to the place ---------- */
function setting() {
  const f = $('#theme')?.closest('.field'); if (!f) return; let s = $('#sky-set'); if (!s) { s = document.createElement('div'); s.id = 'sky-set'; s.setAttribute('data-noi18n', ''); f.after(s); }
  const own = /^mustatar/.test(store.get('theme', 'mustatar'));
  s.innerHTML = `<label class="check"><input type="checkbox" id="sky-on"${store.get('skyOn', true) !== false ? ' checked' : ''}${own ? '' : ' disabled'}> <span>${L('Living sky behind the app', 'سماء حية خلف التطبيق')}<small class="muted">${own ? L('It follows the prayers of your day, or the weather you choose.', 'تتبع أوقات الصلاة في يومك، أو الجو الذي تختاره.') : L('Choose a Mustatar theme above to use it.', 'اختر أحد مظاهر مستطر أعلاه لاستعمالها.')}</small></span></label>
    <label class="check"><input type="checkbox" id="sky-still"${store.get('skyStill', false) ? ' checked' : ''}> <span>${L('Keep it still (saves battery)', 'اجعلها ثابتة (توفّر البطارية)')}</span></label>
    <button type="button" class="ghost" id="sky-go"${on() ? '' : ' disabled'}>${L('Choose the weather and its sound', 'اختر الجو وصوته')}</button>
    <details class="sky-by"><summary>${L('Who recorded the sounds', 'من سجّل الأصوات')}</summary><small class="muted" dir="ltr">Rain: alex36917 (CC BY) · Thunder: digifishmusic (CC BY) · Wind: felix.blume · Birds: kvgarlic · Stream: gluckose · Night: Lisa Redfern. freesound.org and soundbible.com, edited by Porrumentzio for Blanket and by Mustatar.</small></details>`;
  $('#sky-on').onchange = e => { store.set('skyOn', e.target.checked); window.JundApplyTheme?.(); setting(); }; $('#sky-still').onchange = e => { store.set('skyStill', e.target.checked); go(); };
  $('#sky-go').onclick = () => { J.show('assistant'); setTimeout(enter, 60); };
}

/* ---------- start ---------- */
new MutationObserver(() => { if (on()) { hero(); aim(); go(); } if (document.body.dataset.screen === 'settings') setting(); }).observe(document.body, { attributes: true, attributeFilter: ['data-screen', 'class'] });
addEventListener('scroll', () => { if (!on() || inside || document.body.dataset.screen !== 'assistant') return; aim(); if (stillOnly() && !testing) { view = { ...goal }; paint(40); } }, { passive: true });
addEventListener('resize', () => { if (on()) { aim(); if (stillOnly()) go(); } });
document.addEventListener('visibilitychange', () => { Snd.level(); if (document.hidden) stop(); else { sync(); minute(); } });
calm.addEventListener?.('change', go); setInterval(() => { if (!document.hidden && on() && chosen() === 'auto') sync(); }, 60000);
window.JundSky = { W, IDS, now, chosen, on, wantsNight, byPrayer, sync, choose, enter, leave, inside: () => inside, sound: Snd, mixOf, mixer, letters, people, own: Own, setting,
  // for pictures and tests: one still picture of a sky, and how light the drawing is
  still(id, v = {}) { seen = who(); if (!cv) make(); stop(); cur = to = Object.assign(target(id), v.set || {}); wId = id; tt = 1; for (const k of VK) if (k in v) view[k] = v[k]; goal = { ...view }; inside = !!v.inside; flash = v.flash || 0; seed = v.seed || 3; bx = v.bx ?? 0; umb = cur.rain > .2 ? 1 : 0; shown = N.ready ? 1 : 0; cam.now = v.cam || [0, 0]; paint(v.t ?? 40); flash = 0; return !dead; },
  pictures: () => { if (!cv) make(); return N.load(); },
  look: () => ({ id: wId, view: { ...view }, dead, ready: !!N?.ready, el: cur?.el, w: cv?.width, h: cv?.height, cam: [...cam.now] }) };
arrive();
// the colours at once; the drawing itself one moment after the first picture of the app is on the glass, so that it never waits for the scenery
if (testing || !on()) sync(); else { root.setAttribute('data-sky', ''); tellColour(now()); requestAnimationFrame(() => setTimeout(sync, 0)); }
})();
