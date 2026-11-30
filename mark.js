/* Mustatar — the living mark: the letter mīm (م), the first letter of مستطر, drawn in one line, with a small ink dot.
   Calm when idle (it writes itself once); while the app is working, the pen keeps writing it. */
(() => {
'use strict';
function mark(size = 32, busy = false) {
  // م on the line (سطر): the head sits on the baseline, the line runs on (right to left, as it is written), the next line waits below,
  // and the saffron dot is the pen — where the writing is now
  return `<svg class="mk${busy ? ' busy' : ''}" width="${size}" height="${size}" viewBox="0 0 512 512" aria-hidden="true">
    <g transform="translate(14 8)"><path class="mk-p" pathLength="100" d="M340 282 A50 50 0 1 1 340 182 A50 50 0 1 1 340 282 H158" fill="none" stroke-width="40" stroke-linecap="round"/>
    <path class="mk-l" d="M372 368 H204" fill="none" stroke-width="26" stroke-linecap="round" opacity=".3"/>
    <circle class="mk-d" cx="112" cy="282" r="25"/></g></svg>`;
}
window.MustatarMark = mark;
window.JundMark = { svg: (size = 30) => `<span class="mk-tile" style="width:${size}px;height:${size}px">${mark(Math.round(size * 0.92))}</span>` };
})();
