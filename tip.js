/* The name of an icon button, and its key, when the mouse rests on it. The first waits a moment; while one is showing, or
   has only just gone, the next comes at once. */
(function () {
  'use strict';
  var tip = document.createElement('div'), wait = 0, gone = 0, at = null; tip.id = 'tip'; tip.hidden = true; tip.setAttribute('aria-hidden', 'true'); document.body.appendChild(tip);
  function hide() { clearTimeout(wait); at = null; if (!tip.hidden) { tip.hidden = true; gone = Date.now(); } }
  function show(e, now) {
    if (!e.isConnected) return;
    tip.textContent = e.getAttribute('data-tip') || e.getAttribute('data-tip-slim'); var k = e.getAttribute('data-key'); if (k) { var b = document.createElement('kbd'); b.textContent = /Mac|iP/.test(navigator.platform) ? k.replace('Ctrl ', '\u2318') : k; tip.appendChild(b); }
    tip.className = now ? 'now' : ''; tip.hidden = false;
    var r = e.getBoundingClientRect(), w = tip.offsetWidth, x = Math.max(6, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 6)), up = r.bottom + 40 > innerHeight;
    tip.style.left = x + 'px'; tip.style.top = (up ? r.top - tip.offsetHeight - 4 : r.bottom + 4) + 'px'; tip.style.transformOrigin = r.left + r.width / 2 - x + 'px ' + (up ? '100%' : '0');
  }
  document.addEventListener('pointerover', function (ev) {
    if (ev.pointerType !== 'mouse') return;
    var e = ev.target.closest('[data-tip], .nav-slim [data-tip-slim]'); if (e === at) return;
    var now = !tip.hidden || Date.now() - gone < 300; hide(); if (!e) return; at = e;
    if (now) show(e, true); else wait = setTimeout(function () { show(e); }, 450);
  });
  ['pointerdown', 'keydown', 'wheel'].forEach(function (k) { document.addEventListener(k, hide, { passive: true }); });
})();
