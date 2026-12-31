/* Mustatar — "it's working" everywhere. Any status that starts with ⏳ (transcribing, reading, making notes…)
   becomes a moving spinner with shimmering text and a seconds counter, so you can see it is not stuck. (No line at the top of the screen: his wish of 31 December.) */
(() => {
'use strict';
const HG = /^\s*⏳\s*/;
const live = new Set();
function mark(el, text) {
  el.classList.add('is-working');
  if (!el.dataset.w0) el.dataset.w0 = Date.now();
  el.dataset.wt = text; live.add(el);
}
function unmark(el) { el.classList.remove('is-working'); delete el.dataset.w0; delete el.dataset.wt; delete el.dataset.sec; live.delete(el); }
function scan(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = w.currentNode.nodeType === 3 ? w.currentNode : w.nextNode(); n; n = w.nextNode()) {
    if (!n.nodeValue.includes('⏳')) continue;
    const el = n.parentElement; if (!el || el.closest('textarea,input,script,style')) continue;
    const i = n.nodeValue.indexOf('⏳');
    n.nodeValue = (n.nodeValue.slice(0, i) + n.nodeValue.slice(i + 1).replace(/^\s*/, '')).replace(/—\s*$/, '— ');
    mark(el, el.textContent);
  }
}
let queued = false;
function check() {
  queued = false;
  for (const el of [...live]) if (!el.isConnected || el.textContent !== el.dataset.wt) unmark(el);
  scan(document.body);
}
new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(check); } })
  .observe(document.body, { childList: true, subtree: true, characterData: true });
check();
setInterval(() => {
  for (const el of live) { const s = Math.round((Date.now() - el.dataset.w0) / 1000); if (s >= 3) el.dataset.sec = s < 60 ? s + 's' : Math.floor(s / 60) + 'm ' + String(s % 60).padStart(2, '0') + 's'; }
}, 1000);

})();
