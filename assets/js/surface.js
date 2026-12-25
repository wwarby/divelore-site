/* The film of the sea's surface at the top of the home page. The still picture is there from the start and is the
   film's first frame; the film takes over once the page has loaded, and never on a visitor who asked for less motion
   or less data. Browsers hiccup when they loop a video, so two players take turns: the film runs one second past
   its loop, and in that second the other player fades in showing the same waves. */
(function () {
  'use strict';
  var LOOP = 12, FADE = 0.45;
  var box = document.querySelector('[data-surface]'); if (!box) return;
  var net = navigator.connection || {};
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || net.saveData || /2g|3g/.test(net.effectiveType || '')) return;
  var tall = matchMedia('(max-aspect-ratio: 1/1)'), on = null, off = null, url = '', seen = true, frame = 0, turn = 0, plain = false;

  function player() {
    var v = document.createElement('video');
    v.muted = v.playsInline = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.disableRemotePlayback = true;
    v.preload = 'auto'; v.tabIndex = -1; v.style.opacity = 0; box.appendChild(v); return v;
  }
  function stop() { cancelAnimationFrame(frame); [on, off].forEach(function (v) { if (v) { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); } }); if (url) URL.revokeObjectURL(url); on = off = null; url = ''; }
  function start() {
    stop();
    var mine = ++turn, first = player(), small = !plain && first.canPlayType('video/mp4; codecs="hvc1.2.4.L153.B0"') === 'probably';
    on = first; off = player();
    fetch('/assets/sea/' + (tall.matches ? 'tall' : 'wide') + (small ? '-hevc' : '') + '.mp4').then(function (r) { if (!r.ok) throw r; return r.blob(); }).then(function (film) {
      if (mine !== turn) return;
      url = URL.createObjectURL(film);
      // A browser can say it plays the smaller file and then not: it gets the one every browser plays.
      first.onerror = function () { if (mine === turn && small) { plain = true; start(); } };
      on.src = off.src = url; play();
    }).catch(function () { /* the still picture stays */ });
  }
  function play() {
    if (!on || !url || !seen || document.hidden) return;
    var p = on.play(); if (p) p.catch(function () { /* saving power: the still picture stays */ });
    cancelAnimationFrame(frame); frame = requestAnimationFrame(watch);
  }
  function rest() { cancelAnimationFrame(frame); if (on) { on.pause(); off.pause(); } }
  function watch() {
    frame = requestAnimationFrame(watch);
    var t = on.currentTime;
    if (t > 0.03 && on.style.opacity !== '1' && on.readyState > 2) on.style.opacity = 1;
    if (on.ended) { on.currentTime = 0; on.play(); return; }              // the other player never got going
    if (t < LOOP) return;
    if (off.paused) { off.style.opacity = 0; off.style.zIndex = 1; on.style.zIndex = 0; var p = off.play(); if (p) p.catch(function () {}); return; }
    var f = Math.min(1, off.currentTime / FADE); off.style.opacity = f;
    if (f === 1) { var was = on; on = off; off = was; was.pause(); was.currentTime = 0; }
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) rest(); else play(); });
  new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; if (seen) play(); else rest(); }, { rootMargin: '100px' }).observe(box);
  (tall.addEventListener ? tall.addEventListener.bind(tall, 'change') : tall.addListener.bind(tall))(start);
  var go = function () { (window.requestIdleCallback || setTimeout)(start); };
  if (document.readyState === 'complete') go(); else addEventListener('load', go);
})();
