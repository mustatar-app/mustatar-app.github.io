/* Mustatar — nothing is lost if the app closes by mistake.
   While you dictate, attach photos or files, or wait for notes to be made, a copy is kept on the phone.
   When it was not finished (the app closed, the phone restarted), Today shows it with one tap to finish it. */
(() => {
'use strict';
const J = window.JN; if (!J) return;
const $ = (s, r = document) => r.querySelector(s);
const A = () => window.ZadLang === 'ar', L = (en, ar) => A() ? ar : en;
const BOOT = Date.now();   // items made before this page opened were cut off
const DB = () => new Promise((res, rej) => {
  const r = indexedDB.open('mustatar-rescue', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('items', { keyPath: 'id' });
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
async function tx(mode, fn) {
  const db = await DB();
  return new Promise((res, rej) => { const t = db.transaction('items', mode); const r = fn(t.objectStore('items')); t.oncomplete = () => res(r?.result); t.onerror = () => rej(t.error); });
}
const keep = (id, item) => tx('readwrite', o => o.put({ ...item, id, at: item.at || Date.now(), page: BOOT })).catch(() => {});
const drop = id => tx('readwrite', o => o.delete(id)).catch(() => {}).then(() => paint());
const all = () => tx('readonly', o => o.getAll()).catch(() => []);
const left = async () => (await all() || []).filter(x => x.page !== BOOT);   // only what an earlier opening left behind

const mmss = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
async function finishVoice(x) {
  const blob = x.blob; if (!blob?.size) return drop(x.id);
  J.show('assistant');
  const file = new File([blob], 'voice.' + (/mp4/.test(blob.type) ? 'm4a' : /ogg/.test(blob.type) ? 'ogg' : 'webm'), { type: (blob.type || 'audio/webm').split(';')[0] });
  const ta = $('#as-text');
  if (ta) { ta.placeholder = L('Writing what you said…', 'أكتب ما قلته…'); }
  try {
    const r = await window.JundAttach.askFile(file, { system: 'You write down speech for a message box. Output ONLY the exact words spoken, in the language(s) spoken (Arabic in Arabic script, English in English), with normal punctuation. No notes, no quotes. If nothing clear was said, output nothing.', user: 'Write down everything said in this audio.', maxTokens: 6000 });
    const t = String(r.text || '').replace(/لم يُسمع كلام في هذا التسجيل\.?|No speech was heard in this recording\.?|[—-]\s*$/g, '').trim();
    if (ta) { ta.value = ((x.before || '') + ' ' + t).trim(); ta.dispatchEvent(new Event('input')); ta.focus(); }
    if (!t) window.JundAttach?.addHome([file]);
  } catch { window.JundAttach?.addHome([file]); if (ta) ta.value = x.before || ''; }
  if (ta) ta.placeholder = L('Message Mustatar…', 'اكتب إلى مستطر…');
  window.JundCal?.toast(L('✓ Your recording is back in the message box. Check it and send.', '✓ رجع تسجيلك إلى مربع الرسالة. راجعه ثم أرسله.'), 6000);
  drop(x.id);
}
function finishFiles(x) {
  J.show('assistant');
  window.JundAttach?.addHome(x.files || []);
  const ta = $('#as-text'); if (ta && x.text && !ta.value.trim()) { ta.value = x.text; ta.dispatchEvent(new Event('input')); }
  drop(x.id);
}
async function finishNew(x) {
  drop(x.id);
  J.show('new'); await J.addFiles?.(x.files || []);
  const u = $('#unit'); if (u && x.unit && !u.value) u.value = x.unit;
}
async function paint() {
  const box = $('#rs-banner'); if (!box) return;
  const items = await left();
  box.hidden = !items.length; if (!items.length) { box.innerHTML = ''; return; }
  box.innerHTML = items.map(x => {
    const what = x.kind === 'voice' ? `🎙 ${L('A voice message you did not send', 'رسالة صوتية لم تُرسل')} <small>(${mmss(x.secs || 0)})</small>`
      : x.kind === 'new' ? `📝 ${L('Files waiting to become notes', 'ملفات كانت ستصير ملاحظات')} <small>(${(x.files || []).length})</small>`
      : `📎 ${L('Photos or files you were about to send', 'صور أو ملفات كنت سترسلها')} <small>(${(x.files || []).length})</small>`;
    return `<div class="rs-row" data-id="${x.id}"><span class="rs-t" dir="auto">${what}<br><small class="muted">${L('The app closed before it was finished. It is kept safe.', 'أُغلق التطبيق قبل إتمامه، وهو محفوظ.')}</small></span>
      <span class="rs-b"><button type="button" class="primary small" data-finish>${L('Finish it', 'أكمله')}</button><button type="button" class="ghost small" data-x aria-label="${L('Delete', 'احذف')}">✕</button></span></div>`;
  }).join('');
  box.querySelectorAll('.rs-row').forEach(row => {
    const x = items.find(i => i.id === row.dataset.id);
    row.querySelector('[data-finish]').onclick = () => x.kind === 'voice' ? finishVoice(x) : x.kind === 'new' ? finishNew(x) : finishFiles(x);
    row.querySelector('[data-x]').onclick = e => { if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = L('Delete?', 'أحذفه؟'); return; } drop(x.id); };
  });
}
async function remind() {
  const items = await left(); if (!items.length) return;
  window.JundCal?.toast(L('Something you started was not finished — it is saved on Today.', 'شيء بدأته لم يكتمل — محفوظ لك في صفحة اليوم.'), 6000);
  paint();
}
window.JundRescue = { keep, drop, all, left, paint };
setTimeout(remind, 1800);
})();
