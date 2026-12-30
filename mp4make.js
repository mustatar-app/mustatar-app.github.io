/* Mustatar — makes Studio's video from the file itself: every picture is taken out of the video, the words are drawn on it, and it
   is packed again, as fast as the phone can (not at the speed of playing). The sound is copied as it is, so it loses nothing.
   Before (30 December 2026) the phone played the video and recorded a hidden page: on iPhone the recording froze after about a
   second (Safari stops sending pictures of a canvas that is not on the page, WebKit bug 240380), and 20 seconds took over 20.
   JundVideo.make answers null when this phone or this file cannot be done this way; Studio then records as before. */
(() => {
'use strict';
const DS = () => (typeof DataStream !== 'undefined' ? DataStream : null);
const can = () => !!(window.VideoDecoder && window.VideoEncoder && window.VideoFrame && window.MP4Box && window.JundMp4 && DS());
const nap = ms => new Promise(r => setTimeout(r, ms));
async function read(file, off, size) { return new Uint8Array(await file.slice(off, off + size).arrayBuffer()); }

// only the description of the file is read (its first or last part); the pictures and the sound are read later, piece by piece
async function open(file) {
  const head = []; let off = 0;
  for (let n = 0; off + 8 <= file.size && n < 2000; n++) {
    const dv = new DataView((await read(file, off, 16)).buffer); let len = dv.getUint32(0);
    const type = String.fromCharCode(dv.getUint8(4), dv.getUint8(5), dv.getUint8(6), dv.getUint8(7));
    if (len === 1 && dv.byteLength >= 16) len = Number(dv.getBigUint64(8)); else if (len === 0) len = file.size - off;
    if (len < 8) break;
    if (type === 'moof') return null;              // recorded in pieces: played and recorded as before
    if (type === 'ftyp' || type === 'moov') head.push(file.slice(off, off + len));
    off += len;
  }
  if (!head.length) return null;
  const mp4 = MP4Box.createFile(); let info = null; mp4.onReady = i => { info = i; }; mp4.onError = () => {};
  const buf = await new Blob(head).arrayBuffer(); buf.fileStart = 0; mp4.appendBuffer(buf); mp4.flush();
  return info && { mp4, info, head: new Uint8Array(buf) };
}
// how the sound was packed (two or more bytes, needed to play it). Read from the bytes themselves: an iPhone's .mov keeps it one box deeper
function soundKey(u, from, size) {
  let p = -1; for (let i = from; i < from + size - 8; i++) if (u[i] === 0x65 && u[i + 1] === 0x73 && u[i + 2] === 0x64 && u[i + 3] === 0x73) { p = i + 8; break; }
  if (p < 0) return null; const end = Math.min(u.length, from + size);
  const next = () => { const tag = u[p++]; let n = 0, b; do { b = u[p++]; n = n << 7 | b & 127; } while (b & 128 && p < end); return { tag, n }; };
  let d = next(); if (d.tag !== 3) return null; const fl = u[p + 2]; p += 3 + (fl & 128 ? 2 : 0) + (fl & 64 ? 1 + u[p + 3] : 0) + (fl & 32 ? 2 : 0);
  d = next(); if (d.tag !== 4 || u[p] !== 0x40) return null; p += 13;   // 0x40: AAC
  d = next(); return d.tag === 5 && d.n > 1 && d.n < 100 && p + d.n <= end ? u.slice(p, p + d.n) : null;
}
// where the film really begins inside a track (cameras write an "edit list": skip this much, or wait this long)
function shift(trak, track, movieScale) {
  let wait = 0; const list = trak.edts?.elst?.entries || [];
  for (const e of list) {
    if (e.media_time < 0) { wait += e.segment_duration / movieScale; continue; }
    return e.media_time / track.timescale - wait;
  }
  return -wait;
}
const samplesOf = (mp4, track, movieScale) => {
  const trak = mp4.getTrackById(track.id), cut = shift(trak, track, movieScale);
  return { trak, list: (trak.samples || []).map(s => ({ off: s.offset, size: s.size, t: s.cts / s.timescale - cut, dts: s.dts / s.timescale - cut, dur: s.duration / s.timescale, key: s.is_sync })) };
};
function boxBytes(box) { const D = DS(), s = new D(undefined, 0, D.BIG_ENDIAN); box.write(s); return new Uint8Array(s.buffer, 8); }
// phones film lying on their side and write "turn it" in the file
function turnOf(track) {
  const m = track.matrix || []; if (!m.length) return 0;
  const a = Math.sign(m[0]), b = Math.sign(m[1]), c = Math.sign(m[3]), d = Math.sign(m[4]);
  if (a > 0 && d > 0 && !b && !c) return 0; if (!a && b > 0 && c < 0) return 90; if (a < 0 && d < 0) return 180; if (!a && b < 0 && c > 0) return 270;
  return null;   // mirrored: rare, left to the other way
}
// reads samples that lie near each other together, 4 MB at a time, and never holds the whole video
function reader(file) {
  let from = 0, buf = new Uint8Array(0);
  return async s => {
    if (s.off < from || s.off + s.size > from + buf.length) { from = s.off; buf = await read(file, from, Math.min(file.size - from, Math.max(4 << 20, s.size))); }
    if (s.off + s.size > from + buf.length) throw new Error('the file is cut short');
    return buf.slice(s.off - from, s.off - from + s.size);
  };
}
const { W } = window.JundMp4 || {};
const bytesOf = w => { const u = new Uint8Array(w.n); let o = 0; for (const x of w.a) { u.set(x, o); o += x.length; } return u; };
const box = (type, fn) => { const w = new W(); w.box(type, fn); return bytesOf(w); };
const full = (type, flags, fn) => { const w = new W(); w.full(type, 0, flags, fn); return bytesOf(w); };
const hdlr = kind => full('hdlr', 0, w => { w.u32(0); w.str(kind); w.u32(0); w.u32(0); w.u32(0); w.u8(0); });
const dinf = () => box('dinf', w => w.full('dref', 0, 0, x => { x.u32(1); x.full('url ', 0, 1, () => {}); }));
const zeros = (w, n) => { for (let i = 0; i < n; i++) w.u8(0); };
function videoTrack(avcC, width, height, samples) {
  return { id: 1, timescale: 90000, lang: 0x55C4, audio: false, width: width * 65536, height: height * 65536, samples, hdlr: hdlr('vide'),
    media: [full('vmhd', 1, w => { w.u32(0); w.u32(0); }), dinf()],
    stsd: full('stsd', 0, s => { s.u32(1); s.box('avc1', w => { zeros(w, 6); w.u16(1); zeros(w, 16); w.u16(width); w.u16(height); w.u32(0x480000); w.u32(0x480000); w.u32(0); w.u16(1); zeros(w, 32); w.u16(24); w.u16(0xffff); w.box('avcC', x => x.bytes(avcC)); }); }) };
}
function audioTrack(asc, rate, channels, timescale, samples) {
  const tag = (t, body) => [t, body.length, ...body];
  const es = tag(3, [0, 2, 0, ...tag(4, [0x40, 0x15, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...tag(5, [...asc])]), ...tag(6, [2])]);
  return { id: 2, timescale, lang: 0x55C4, audio: true, width: 0, height: 0, samples, hdlr: hdlr('soun'),
    media: [full('smhd', 0, w => w.u32(0)), dinf()],
    stsd: full('stsd', 0, s => { s.u32(1); s.box('mp4a', w => { zeros(w, 6); w.u16(1); w.u32(0); w.u32(0); w.u16(channels); w.u16(16); w.u32(0); w.u32(((rate & 0xffff) << 16) >>> 0); w.full('esds', 0, 0, x => x.bytes(new Uint8Array(es))); }); }) };
}
async function encoderFor(width, height) {
  for (const codec of ['avc1.42E01F', 'avc1.42001F', 'avc1.4D401F', 'avc1.64001F', 'avc1.42E028', 'avc1.640028']) {
    const c = { codec, width, height, bitrate: 6_000_000, framerate: 30, avc: { format: 'avc' } };
    try { if ((await VideoEncoder.isConfigSupported(c)).supported) return c; } catch {}
  }
  return null;
}

// draw(ctx, picture, seconds): Studio's own drawing. picture is a canvas standing upright. fps: at most 30 pictures a second
async function make({ file, start, end, width, height, draw, progress = () => {} }) {
  if (!can() || !file) return null;
  const f = await open(file).catch(() => null); if (!f) return null;
  const vt = f.info.videoTracks?.[0], scale = f.info.timescale || 1000; if (!vt) return null;
  const V = samplesOf(f.mp4, vt, scale), turn = turnOf(vt), entries = V.trak.mdia.minf.stbl.stsd.entries;
  if (!V.list.length || turn === null || entries.length !== 1) return null;
  const desc = entries[0].avcC || entries[0].hvcC; if (!desc && !/^(vp0?9|av01)/.test(vt.codec)) return null;
  const inCfg = { codec: vt.codec, codedWidth: vt.video.width, codedHeight: vt.video.height, ...(desc ? { description: boxBytes(desc) } : {}) };
  try { if (!(await VideoDecoder.isConfigSupported(inCfg)).supported) return null; } catch { return null; }
  // the sound: copied when it is AAC (what every phone's camera writes); another kind is left to the other way
  let A = null; const at = f.info.audioTracks || [];
  if (at.length) {
    const t = at.find(x => /^mp4a/.test(x.codec || '')); if (!t) return null;
    const a = samplesOf(f.mp4, t, scale), e = a.trak.mdia.minf.stbl.stsd.entries[0];
    const asc = soundKey(f.head, e.start, e.size); if (!asc || !a.list.length) return null;
    A = { t, asc, list: a.list.filter(s => s.t + s.dur > start + 0.001 && s.t < end) };
    if (A.list.length && A.list[0].t - start > 0.1) return null;   // sound that begins later than the picture
  }
  const outCfg = await encoderFor(width, height); if (!outCfg) return null;

  const list = V.list, len = end - start, out = []; let avcC = null, fail = null, moved = Date.now();
  const enc = new VideoEncoder({ error: e => { fail ||= e; }, output: (c, meta) => {
    const d = meta?.decoderConfig?.description; if (d && !avcC) avcC = new Uint8Array(d.buffer ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d.slice(0));
    const data = new Uint8Array(c.byteLength); c.copyTo(data); out.push({ data, size: data.length, ts: c.timestamp, sync: c.type === 'key' }); moved = Date.now();
  } });
  const page = document.createElement('canvas'); page.width = width; page.height = height; const ctx = page.getContext('2d', { alpha: false });
  const up = document.createElement('canvas'), uc = up.getContext('2d', { alpha: false });
  let made = 0, last = -1, first = null;
  const put = t => {   // the picture that stands in "up", with the words of second t, at its place in the new video
    const ts = Math.round(Math.max(0, t - start) * 1e6); if (ts <= last) return;
    draw(ctx, up, start + ts / 1e6);
    const fr = new VideoFrame(page, { timestamp: ts }); try { enc.encode(fr, { keyFrame: made % 60 === 0 }); } finally { fr.close(); }
    last = ts; made++;
  };
  const show = fr => {
    const w = fr.displayWidth, h = fr.displayHeight, side = turn % 180 !== 0, k = Math.min(1, 1920 / Math.max(w, h));
    const uw = Math.round((side ? h : w) * k), uh = Math.round((side ? w : h) * k);
    if (up.width !== uw || up.height !== uh) { up.width = uw; up.height = uh; }
    uc.save(); uc.translate(uw / 2, uh / 2); uc.rotate(turn * Math.PI / 180); uc.drawImage(fr, -w * k / 2, -h * k / 2, w * k, h * k); uc.restore();
  };
  let ready = false;   // the picture that is on the screen at the first moment has been seen
  const dec = new VideoDecoder({ error: e => { fail ||= e; }, output: fr => {
    try {
      if (fail) return; moved = Date.now();
      if (/^(hlg|pq|smpte2084|arib-std-b67)$/.test(fr.colorSpace?.transfer || '')) { fail = Object.assign(new Error('bright colours (HDR)'), { soft: true }); return; }
      const t = fr.timestamp / 1e6;
      if (t >= end - 0.0005) return;
      if (t <= start + 0.0005) { show(fr); ready = true; first = t; return; }
      if (ready && last < 0) put(start);
      // a video with long still moments (a screen recording): the subtitles still change in time
      while (last >= 0 && t - start - last / 1e6 > 0.12) put(start + last / 1e6 + 0.1);
      if (last >= 0 && t - start - last / 1e6 < 1 / 30 - 0.004) return;
      show(fr); ready = true; put(last < 0 ? start : t);
    } catch (e) { fail ||= e; } finally { fr.close(); }
  } });
  try {
    enc.configure(outCfg); dec.configure(inCfg);
    // begin at the last whole picture before the chosen part
    let i = 0; for (let k = 0; k < list.length; k++) { if (list[k].key && list[k].t <= start + 0.0005) i = k; if (list[k].dts > start + 1) break; }
    const get = reader(file);
    const wait = async busy => { while (busy()) { if (fail) throw fail; if (Date.now() - moved > 12000) throw new Error('stopped'); await nap(4); } };
    for (; i < list.length && list[i].dts < end; i++) {
      const s = list[i], data = await get(s); if (fail) throw fail;
      dec.decode(new EncodedVideoChunk({ type: s.key ? 'key' : 'delta', timestamp: Math.round(s.t * 1e6), data }));
      await wait(() => dec.decodeQueueSize > 6 || enc.encodeQueueSize > 6);
      if (i % 8 === 0) { progress(Math.max(0, Math.min(0.98, last / 1e6 / len))); await nap(0); }
    }
    const inTime = p => Promise.race([p, (async () => { for (;;) { await nap(500); if (fail) throw fail; if (Date.now() - moved > 12000) throw new Error('stopped'); } })()]);
    await inTime(dec.flush()); if (fail) throw fail;
    if (ready && last < 0) put(start);
    while (last >= 0 && len - last / 1e6 > 0.15) put(start + last / 1e6 + 0.1);
    await inTime(enc.flush()); if (fail) throw fail;
  } finally { for (const x of [dec, enc]) try { x.close(); } catch {} page.width = up.width = 1; }
  if (!out.length || !avcC || out.length !== made) throw new Error('no picture came out');

  // pictures in the order they are packed; each lasts until the next one
  const order = out.map(o => o.ts).sort((a, b) => a - b), tick = us => Math.round(us * 0.09);
  const vs = out.map((o, n) => ({ data: o.data, size: o.size, sync: o.sync, dts: tick(order[n]), cto: tick(o.ts) - tick(order[n]), dur: Math.max(1, tick(n + 1 < order.length ? order[n + 1] : len * 1e6) - tick(order[n])) }));
  const tracks = [videoTrack(avcC, width, height, vs)];
  if (A?.list.length) {
    const get = reader(file), ts = A.t.timescale, as = [];
    for (const s of A.list) { const data = await get(s); as.push({ data, size: data.length, sync: true, cto: 0, dts: 0, dur: Math.round(s.dur * ts) }); }
    tracks.push(audioTrack(A.asc, A.t.audio?.sample_rate || ts, A.t.audio?.channel_count || 2, ts, as));
  }
  const r = window.JundMp4.write(tracks, null); progress(1);
  return { blob: new Blob(r.parts, { type: 'video/mp4' }), seconds: r.seconds, tracks: r.tracks };
}
window.JundVideo = { make, can, open, turnOf };
})();
