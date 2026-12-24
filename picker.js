/* Mustatar — our own pop-ups instead of the phone's grey ones:
   every drop-down list (<select>) opens as a sheet in Mustatar's look (fonts, colours, day and night), with a search
   box when the list is long; "type to confirm" and simple messages use the same sheet. */
(() => {
'use strict';
const A = () => window.ZadLang === 'ar', L = (en, ar) => A() ? ar : en;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CHECK = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';
const XI = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

function sheet(cls) {
  const d = document.createElement('dialog'); d.className = 'pk ' + (cls || ''); d.setAttribute('data-noi18n', '');
  d.dir = A() ? 'rtl' : 'ltr';
  d.addEventListener('click', e => { if (e.target === d) d.close(); });
  d.addEventListener('close', () => d.remove());
  return d;
}
// what the list is about: its aria-label, its <label>, or the text just before it
function titleOf(s) {
  if (s.getAttribute('aria-label')) return s.getAttribute('aria-label');
  const lab = s.labels?.[0] || s.closest('label');
  if (lab) { const c = lab.cloneNode(true); c.querySelectorAll('select, option, small, input, button').forEach(x => x.remove()); const t = c.textContent.replace(/\s+/g, ' ').trim(); if (t) return t; }
  return s.title || '';
}
function pick(s) {
  const d = sheet('pk-list'), title = titleOf(s), rows = [];
  for (const el of s.children) {
    if (el.tagName === 'OPTGROUP') { rows.push({ group: el.label }); for (const o of el.children) rows.push({ o }); }
    else if (el.tagName === 'OPTION') rows.push({ o: el });
  }
  const opts = rows.filter(r => r.o && !r.o.hidden);
  const long = opts.length > 12;
  d.innerHTML = `<div class="pk-top"><b dir="auto">${esc(title || L('Choose', 'اختر'))}</b><button type="button" class="pk-x" aria-label="${L('Close', 'إغلاق')}">${XI}</button></div>
    ${long ? `<input type="search" class="pk-q" dir="auto" placeholder="${L('Search…', 'ابحث…')}" autocomplete="off">` : ''}
    <div class="pk-opts" role="listbox">${rows.map(r => r.group != null ? `<div class="pk-g" dir="auto">${esc(r.group)}</div>`
      : r.o.hidden ? '' : `<button type="button" role="option" class="pk-o${r.o.selected ? ' on' : ''}" data-i="${[...s.options].indexOf(r.o)}" ${r.o.disabled ? 'disabled' : ''} aria-selected="${r.o.selected}"><span dir="auto">${esc(r.o.textContent.trim())}</span><i>${r.o.selected ? CHECK : ''}</i></button>`).join('')}</div>`;
  document.body.appendChild(d); d.showModal();
  d.querySelector('.pk-x').onclick = () => d.close();
  d.querySelectorAll('.pk-o').forEach(b => b.onclick = () => {
    const i = +b.dataset.i;
    if (s.selectedIndex !== i) { s.selectedIndex = i; s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true })); }
    d.close(); s.focus?.({ preventScroll: true });
  });
  const q = d.querySelector('.pk-q');
  if (q) q.oninput = () => { const t = q.value.trim().toLowerCase(); d.querySelectorAll('.pk-o').forEach(b => { b.hidden = !!t && !b.textContent.toLowerCase().includes(t); }); d.querySelectorAll('.pk-g').forEach(g => { g.hidden = !!t; }); };
  requestAnimationFrame(() => d.querySelector('.pk-o.on')?.scrollIntoView({ block: 'center' }));
}
// a tap on any drop-down opens our sheet instead of the phone's list (keyboard use keeps the normal one)
document.addEventListener('mousedown', e => {
  const s = e.target.closest?.('select');
  if (!s || s.multiple || s.disabled || s.size > 1 || s.hasAttribute('data-native')) return;
  e.preventDefault(); pick(s);
}, true);

// "type DELETE to confirm" and similar, in our look; resolves with the text or null
function ask(msg, opts = {}) {
  return new Promise(res => {
    const d = sheet('pk-ask'); let v = null;
    d.innerHTML = `<div class="pk-top"><b dir="auto">${esc(msg)}</b></div>
      <input type="${opts.type || 'text'}" class="pk-in" dir="auto" autocomplete="off" placeholder="${esc(opts.placeholder || '')}" value="${esc(opts.value || '')}">
      <div class="cf-b"><button type="button" class="ghost" data-v="0">${esc(opts.no || L('Cancel', 'إلغاء'))}</button><button type="button" class="${opts.danger ? 'primary cf-danger' : 'primary'}" data-v="1">${esc(opts.yes || L('OK', 'موافق'))}</button></div>`;
    document.body.appendChild(d); d.showModal();
    const inp = d.querySelector('.pk-in'); setTimeout(() => inp.focus(), 30);
    const done = ok => { v = ok ? inp.value : null; d.close(); };
    d.querySelector('[data-v="1"]').onclick = () => done(true); d.querySelector('[data-v="0"]').onclick = () => done(false);
    inp.onkeydown = e => { if (e.key === 'Enter') done(true); };
    d.addEventListener('close', () => res(v));
  });
}
// a plain message with one button
function say(msg) {
  return new Promise(res => {
    const d = sheet('pk-ask');
    d.innerHTML = `<div class="pk-top"><b dir="auto">${esc(msg)}</b></div><div class="cf-b"><button type="button" class="primary" data-v="1">${L('OK', 'حسنًا')}</button></div>`;
    document.body.appendChild(d); d.showModal();
    d.querySelector('[data-v="1"]').onclick = () => d.close();
    d.addEventListener('close', () => res());
  });
}
// a question with two answers, in our look; resolves with true or false (closing it is a no)
function yesNo(title, more, yes, no) {
  return new Promise(res => {
    const d = sheet('pk-ask'); let v = false;
    d.innerHTML = `<div class="pk-top"><b dir="auto">${esc(title)}</b></div>${more ? `<p class="pk-more" dir="auto">${esc(more)}</p>` : ''}<div class="cf-b"><button type="button" class="ghost" data-v="0">${esc(no || L('No', 'لا'))}</button><button type="button" class="primary" data-v="1">${esc(yes || L('Yes', 'نعم'))}</button></div>`;
    document.body.appendChild(d); d.showModal();
    d.querySelector('[data-v="1"]').onclick = () => { v = true; d.close(); }; d.querySelector('[data-v="0"]').onclick = () => d.close();
    d.addEventListener('close', () => res(v));
  });
}
window.JundYesNo = yesNo;
window.alert = m => { say(String(m ?? '')); };
window.JundPick = pick; window.JundAsk = ask; window.JundSay = say;
})();
