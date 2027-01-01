/* Mustatar — the full transcript of a recording (1 January 2027): every word as it was heard, with its time.
   Tap a sentence to hear it; the sentence being said is lit while the sound plays. Search, copy, text file, PDF.
   The words come from the recording's own timeline (app.js hearFile / takeServerJob): { s, e, t, m } for each minute, where
   m = [place in t, second, …] says where each sentence begins. A recording heard before today has no m: its times are the
   minutes only, and no finer time is made up. Nothing here uses the internet or the AI.
   Not for YouTube: those words are for notes, and are not promised to be word for word. */
(() => {
'use strict';
const J = window.JN; if (!J) return;
const { esc } = J, AR = () => window.ZadLang === 'ar', L = (en, ar) => AR() ? ar : en;
const time = sec => { sec = Math.max(0, Math.floor(sec)); const h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, s = String(sec % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`; };
const clock = sec => J.ar(time(sec));
const can = tl => !!tl?.length && !tl[0].yt && tl.some(p => p.t);

/* the sentences, each with the second it begins; a new paragraph after a pause, or after about 45 seconds */
function sentences(timeline) {
  const out = [];
  for (const p of timeline) {
    if (!p.t) continue;
    const m = [];
    for (let i = 0; i + 1 < (p.m?.length || 0); i += 2) { const at = p.m[i], sec = p.m[i + 1]; if (Number.isFinite(at) && Number.isFinite(sec) && at < p.t.length && (!m.length || at > m.at(-1)[0])) m.push([at, sec]); }
    if (!m.length || m[0][0] > 0) m.unshift([0, 0]);
    m.forEach(([at, sec], i) => {
      const raw = p.t.slice(at, m[i + 1]?.[0] ?? p.t.length), t = raw.trim(); if (!t) return;
      out.push({ at: Math.min(p.s + sec, Math.max(p.s, p.e)), t, gap: /\n\s*$/.test(raw) });
    });
  }
  return out;
}
function paragraphs(list) {
  const out = []; let cur = null;
  for (const x of list) {
    if (!cur || cur.end || x.at - cur.at >= 45) out.push(cur = { at: x.at, items: [], end: false });
    cur.items.push(x); if (x.gap) cur.end = true;
  }
  return out;
}
const plain = (doc, withTimes = true) => paragraphs(sentences(doc.timeline)).map(p => (withTimes ? `[${time(p.at)}] ` : '') + p.items.map(x => x.t).join(' ')).join('\n\n');
// letters without their marks, so that «الصلاه» finds «الصلاةُ»; `at` gives back the place in the words as they stand
function bare(s) {
  let out = ''; const at = [];
  for (let i = 0; i < s.length; i++) { const c = s[i].toLowerCase().replace(/[\p{M}ـ]/gu, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي'); for (const x of c) { out += x; at.push(i); } }
  at.push(s.length); return { out, at };
}

const PLAY = '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6L19 12z"/></svg>', PAUSE = '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z"/></svg>';
async function open(doc) {
  document.getElementById('fw-dlg')?.remove();
  const list = sentences(doc.timeline), paras = paragraphs(list), total = Math.max(doc.heard?.total || 0, doc.timeline.at(-1)?.e || 0), lang = J.langOf(list.map(x => x.t).join(' ').slice(0, 4000));
  const date = J.dateText(doc.date, AR() ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const d = document.createElement('dialog'); d.id = 'fw-dlg'; d.className = 'pd-dlg fw-dlg'; d.dir = L('ltr', 'rtl'); d.setAttribute('data-noi18n', '');
  let k = 0;
  d.innerHTML = `<div class="pd-top"><div class="fw-head"><b dir="auto">${esc(doc.title)}</b><small>${date} · ${clock(total)}</small></div><button type="button" class="icon-btn" data-x aria-label="${L('Close', 'إغلاق')}">✕</button></div>
    <div class="fw-find"><input type="search" id="fw-q" dir="auto" placeholder="${L('Search the words', 'ابحث في الكلام')}" aria-label="${L('Search the words', 'ابحث في الكلام')}"><span id="fw-n" aria-live="polite"></span>
      <button type="button" class="icon-btn" data-prev aria-label="${L('Previous', 'السابق')}" hidden>↑</button><button type="button" class="icon-btn" data-next aria-label="${L('Next', 'التالي')}" hidden>↓</button></div>
    <div class="fw-body" tabindex="-1">${paras.map(p => `<section dir="${J.dirOf(p.items[0].t) || 'auto'}"><button type="button" class="fw-at" data-sec="${p.at}" dir="ltr">${clock(p.at)}</button><p dir="auto">${p.items.map(x => `<span class="fw-s" data-k="${k++}">${esc(x.t)}</span>`).join(' ')}</p></section>`).join('')}
      <p class="fw-note">${L('Written by the computer as it heard it. Listen again before you quote it, above all verses, hadiths, names and numbers.', 'كتبه الحاسوب كما سمعه. أعد السماع قبل أن تنقل عنه، وخاصة الآيات والأحاديث والأسماء والأرقام.')}</p></div>
    <div class="fw-play" hidden dir="ltr"><button type="button" class="fw-pp" data-pp aria-label="${L('Play', 'تشغيل')}">${PLAY}</button><span id="fw-now">${clock(0)}</span><input type="range" min="0" max="${Math.max(1, total)}" step="1" value="0" aria-label="${L('Place in the recording', 'الموضع في التسجيل')}"><button type="button" class="fw-speed" data-speed>${J.ar('1')}×</button></div>
    <p class="fw-gone" hidden>${L('The sound is no longer on this phone. The words stay.', 'لم يعد الصوت على هذا الجوال. الكلام باقٍ.')}</p>
    <div class="pd-foot"><button type="button" class="ghost" data-copy>${L('Copy', 'نسخ')}</button><button type="button" class="ghost" data-txt>${L('Text file', 'ملف نصي')}</button><button type="button" class="primary" data-pdf>PDF</button></div>`;
  document.body.append(d); d.showModal(); d.querySelector('.fw-body').focus({ preventScroll: true });
  const $ = s => d.querySelector(s), body = $('.fw-body'), spans = [...d.querySelectorAll('.fw-s')];
  let au = null, url = '', lit = -1, follow = true, hits = [], hit = -1;
  $('[data-x]').onclick = () => d.close();
  d.addEventListener('close', () => { au?.pause(); if (url) URL.revokeObjectURL(url); d.remove(); });

  /* ---------- the sound ---------- */
  const see = el => { const r = el.getBoundingClientRect(), b = body.getBoundingClientRect(); if (r.top < b.top + 30 || r.bottom > b.bottom - 50) body.scrollTo({ top: body.scrollTop + r.top - b.top - b.height / 3, behavior: 'smooth' }); };
  const light = sec => {
    let a = 0, z = list.length - 1; while (a < z) { const m = (a + z + 1) >> 1; if (list[m].at <= sec + 0.05) a = m; else z = m - 1; }
    if (a === lit) return; spans[lit]?.classList.remove('on'); lit = a; spans[a]?.classList.add('on'); if (follow && !au?.paused) see(spans[a]);
  };
  const goTo = sec => { if (!au) return; follow = true; au.currentTime = sec; $('.fw-play input').value = sec; $('#fw-now').textContent = clock(sec); light(sec); au.play().catch(() => {}); };
  ['touchmove', 'wheel'].forEach(n => body.addEventListener(n, () => { follow = false; }, { passive: true }));   // reading elsewhere: the page stays where the finger left it
  body.addEventListener('click', e => {
    if (String(getSelection())) return;   // words are being picked to copy
    const s = e.target.closest('.fw-s'), t = e.target.closest('.fw-at'); if (!s && !t) return;
    if (!au) return gone.hidden || window.JundCal?.toast?.(gone.textContent, 3500);
    goTo(s ? list[+s.dataset.k].at : +t.dataset.sec);
  });
  const gone = $('.fw-gone'), bar = $('.fw-play');
  window.JundRecs?.audioFor?.(doc.txid).catch(() => null).then(blob => {
    if (!d.isConnected) return;
    if (!blob) { gone.hidden = false; return; }
    au = new Audio(); au.preload = 'metadata'; au.src = url = URL.createObjectURL(blob); bar.hidden = false; d.classList.add('has-sound');
    const pp = $('[data-pp]'), rg = bar.querySelector('input'), face = () => { pp.innerHTML = au.paused ? PLAY : PAUSE; pp.setAttribute('aria-label', au.paused ? L('Play', 'تشغيل') : L('Pause', 'إيقاف مؤقت')); };
    pp.onclick = () => { if (au.paused) { follow = true; au.play().catch(() => {}); } else au.pause(); };
    au.onplay = au.onpause = au.onended = face;
    au.ontimeupdate = () => { rg.value = au.currentTime; $('#fw-now').textContent = clock(au.currentTime); light(au.currentTime); };
    au.onerror = () => { au = null; bar.hidden = true; gone.hidden = false; gone.textContent = L('This sound cannot be played here. The words stay.', 'لا يمكن تشغيل هذا الصوت هنا. الكلام باقٍ.'); };
    rg.oninput = () => { au.currentTime = +rg.value; follow = true; light(+rg.value); };
    const SP = [1, 1.25, 1.5, 2, 0.75]; let sp = 0; $('[data-speed]').onclick = e => { sp = (sp + 1) % SP.length; au.playbackRate = SP[sp]; e.target.textContent = J.ar(String(SP[sp])) + '×'; };
  });

  /* ---------- search ---------- */
  const find = () => {
    const q = bare($('#fw-q').value.trim()).out; hits = []; hit = -1;
    spans.forEach((el, i) => {
      const t = list[i].t; if (!q) { if (el.children.length) el.textContent = t; return; }
      const b = bare(t); let html = '', from = 0, p = b.out.indexOf(q); if (p < 0) { if (el.children.length) el.textContent = t; return; }
      for (; p >= 0; p = b.out.indexOf(q, p + q.length)) { const s = b.at[p], e = b.at[p + q.length - 1] + 1; let end = e; while (end < t.length && /\p{M}/u.test(t[end])) end++; html += esc(t.slice(from, s)) + `<mark>${esc(t.slice(s, end))}</mark>`; from = end; }
      el.innerHTML = html + esc(t.slice(from));
    });
    hits = q ? [...d.querySelectorAll('.fw-s mark')] : []; move(1, true);
  };
  const move = (by, first) => {
    hits[hit]?.classList.remove('now'); const any = hits.length; hit = any ? (hit + by + any) % any : -1;
    $('[data-prev]').hidden = $('[data-next]').hidden = any < 2;
    $('#fw-n').textContent = !$('#fw-q').value.trim() ? '' : any ? L(`${hit + 1} of ${any}`, `${J.ar(hit + 1)} من ${J.ar(any)}`) : L('Not found', 'لا يوجد');
    if (any) { hits[hit].classList.add('now'); follow = false; see(hits[hit]); } else if (!first) return;
  };
  let wait; $('#fw-q').oninput = () => { clearTimeout(wait); wait = setTimeout(find, 180); };
  $('#fw-q').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); move(e.shiftKey ? -1 : 1); } };
  $('[data-next]').onclick = () => move(1); $('[data-prev]').onclick = () => move(-1);

  /* ---------- taking it out ---------- */
  const name = `${doc.title} - ${L('transcript', 'النص كاملًا')}`;
  $('[data-copy]').onclick = async e => { const b = e.target; try { await navigator.clipboard.writeText(plain(doc, false)); b.textContent = L('✓ Copied', '✓ نُسخ'); setTimeout(() => { b.textContent = L('Copy', 'نسخ'); }, 2500); } catch { window.JundCal?.toast?.(L('Could not copy. Use the text file.', 'تعذّر النسخ. استعمل الملف النصي.')); } };
  $('[data-txt]').onclick = () => J.download(new Blob([`${doc.title}\n${date} · ${time(total)}\n\n${plain(doc)}\n`], { type: 'text/plain;charset=utf-8' }), J.safeName(name) + '.txt');
  $('[data-pdf]').onclick = async () => {
    const num = s => /^(ar|ur|fa)$/.test(lang) ? s.replace(/\d/g, c => '٠١٢٣٤٥٦٧٨٩'[c]) : s, words = list.reduce((n, x) => n + x.t.split(/\s+/).length, 0);
    await window.JundPdf?.open({ title: name, lang, date, size: words > 5000 ? 'a4' : 'phone',   // an hour of speech on phone pages would be about 60 pages
      html: `<div class="md">${paras.map(p => `<p><b class="fw-pt">${num(time(p.at))}</b> ${esc(p.items.map(x => x.t).join(' '))}</p>`).join('')}</div>` });
  };
  return d;
}

/* ---------- on an open note made from a recording ---------- */
function onLesson(l) {
  document.getElementById('rt-words')?.remove();
  const box = document.getElementById('result-tools'); if (!box || l.draft || !can(l.timeline)) return;
  const html = window.JundHub.tile('rt-words', 'sheet', 'Full transcript', 'النص كاملًا'), proof = document.getElementById('rt-proof');
  if (proof) proof.insertAdjacentHTML('beforebegin', html); else box.insertAdjacentHTML('beforeend', html);
  document.getElementById('rt-words').onclick = () => open({ title: l.notes?.title || l.unit, date: l.date, timeline: l.timeline, heard: l.heard, txid: l.txid });
}
window.JundTranscript = { can, open, onLesson, sentences, paragraphs, plain };
})();
