/* The home page's things to try. Each is on its own, so one that fails leaves the rest. */
(function () {
  'use strict';
  var $ = function (s, el) { return (el || document).querySelector(s); }, $$ = function (s, el) { return [].slice.call((el || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); }, mix = function (a, b, t) { return a + (b - a) * t; };
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var used = {}, tried = function (demo) { if (used[demo]) return; used[demo] = 1; if (window.usage) window.usage.track('demo_used', { demo: demo }); };
  var near = function (el, fn, margin) {
    if (!('IntersectionObserver' in window)) return fn();
    var o = new IntersectionObserver(function (l) { if (l.some(function (e) { return e.isIntersecting; })) { o.disconnect(); fn(); } }, { rootMargin: margin || '600px' }); o.observe(el);
  };
  var watch = function (el, fn) { if ('IntersectionObserver' in window) new IntersectionObserver(function (l) { fn(l[l.length - 1].isIntersecting); }).observe(el); else fn(true); };
  /* A marker you drag up and down a rope, with the keyboard too. */
  function marker(water, knob, lo, hi, set) {
    var v = +knob.getAttribute('aria-valuenow');
    var go = function (n) { v = clamp(Math.round(n), lo, hi); knob.style.setProperty('--p', (v - lo) / (hi - lo)); knob.setAttribute('aria-valuenow', v); knob.setAttribute('aria-valuetext', v + ' m'); $('b', knob).textContent = v; set(v); };
    var from = function (e) { var r = water.getBoundingClientRect(); go(lo + (e.clientY - r.top - 34) / (r.height - 68) * (hi - lo)); };
    water.addEventListener('pointerdown', function (e) { water.setPointerCapture(e.pointerId); water.classList.add('is-used'); from(e); e.preventDefault(); knob.focus({ preventScroll: true }); });
    water.addEventListener('pointermove', function (e) { if (water.hasPointerCapture(e.pointerId)) from(e); });
    knob.addEventListener('keydown', function (e) { var d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1, PageDown: 5, PageUp: -5 }[e.key]; if (e.key === 'Home') go(lo); else if (e.key === 'End') go(hi); else if (d) go(v + d); else return; e.preventDefault(); });
    go(v); return function () { return v; };
  }

  /* 1. What did you see? */
  (function () {
    var form = $('[data-find]'), input = $('input', form), out = $('[data-find-out]'), count = $('[data-find-count]'), page = out.dataset.page, wait, start = out.innerHTML;
    var small = matchMedia('(max-width: 699px)').matches;
    $$('li', out).forEach(function (li, i) { li.style.setProperty('--i', i); });
    function run() {
      var q = input.value.trim();
      if (!q) { out.innerHTML = start; count.textContent = ''; return; }
      window.catalogue.load().then(function () {
        if (input.value.trim() !== q) return;
        var rows = window.catalogue.search({ text: q }), n = rows.length;
        count.textContent = n ? (n === 1 ? count.dataset.one : count.dataset.many.replace('{n}', n.toLocaleString(document.documentElement.lang))) : count.dataset.none;
        out.textContent = '';
        rows.slice(0, small ? 8 : 12).forEach(function (r, i) {
          var li = document.createElement('li'), a = document.createElement('a'), im = new Image(), s = document.createElement('span');
          li.className = 'pop'; li.style.setProperty('--i', i); a.href = page + '#' + r[0]; im.alt = ''; im.src = window.catalogue.picture(r); im.width = 320; im.height = Math.round(320 / r[6]); s.textContent = r[1];
          a.append(im, s); li.append(a); out.append(li);
        });
        tried('search');
      }).catch(function () { if (input.value.trim() === q) count.textContent = count.dataset.offline; });
    }
    input.addEventListener('input', function () { clearTimeout(wait); wait = setTimeout(run, 160); });
    input.addEventListener('focus', function () { window.catalogue.load().catch(function () { /* said when they search */ }); }, { once: true });
    form.addEventListener('submit', function (e) { e.preventDefault(); clearTimeout(wait); run(); if (small) input.blur(); });
    $$('[data-find-tries] button').forEach(function (b) { b.addEventListener('click', function () { input.value = b.textContent; run(); }); });
  })();

  /* A believable profile: down to the deepest point, a wander, and a safety stop. */
  function profile(depth, w, h, seed) {
    var pts = [[0, 0], [0.07, 0.7], [0.14, 1], [0.24, 0.9 + (seed % 3) * 0.03], [0.36, 0.95], [0.5, 0.7], [0.64, 0.58], [0.76, 0.4], [0.84, 5 / Math.max(depth, 6)], [0.94, 5 / Math.max(depth, 6)], [1, 0]];
    return pts.map(function (p, i) { return (i ? 'L' : 'M') + (p[0] * w).toFixed(1) + ' ' + (3 + Math.min(1, p[1]) * h * clamp(depth / 40, 0.3, 1)).toFixed(1); }).join('');
  }
  /* 2. Log it. */
  (function () {
    var box = $('[data-log]'), d = box.dataset, stack = $('[data-log-stack]'), save = $('[data-log-save]'), time = $('[data-log-time]'), said = $('[data-log-saved]'), mins = 45, number = 214;
    var depth = marker($('[data-log-water]'), $('[data-log-float]'), 0, 40, function () {});
    var step = function (n) { mins = clamp(mins + n, 5, 95); time.textContent = mins; };
    $('[data-log-less]').onclick = function () { step(-5); }; $('[data-log-more]').onclick = function () { step(5); };
    $$('[data-pick]').forEach(function (b) { b.onclick = function () { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); }; });
    function entry(no, title, dep, min, faces, fresh) {
      var el = document.createElement('div'); el.className = 'entry' + (fresh ? ' is-new' : '');
      var a = document.createElement('small'), b = document.createElement('b'), p = document.createElement('p'), life = document.createElement('div');
      a.textContent = d.number.replace('{n}', no); b.textContent = title; var n = faces.length; p.textContent = [dep + ' m', min + ' ' + d.unit].concat(n ? (n === 1 ? d.speciesOne : d.species.replace('{n}', n)) : []).map(function (x) { return '\u2068' + x + '\u2069'; }).join(' · ');
      life.className = 'entry__life'; faces.slice(0, 3).forEach(function (s) { var i = new Image(); i.src = s; i.alt = ''; i.loading = 'lazy'; life.append(i); });
      el.append(a, b, p, life);
      el.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 300 46" preserveAspectRatio="none" aria-hidden="true"><path d="' + profile(dep, 300, 38, no) + '" fill="rgba(127,227,242,.3)" stroke="#fff" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg>');
      stack.prepend(el); while (stack.children.length > 3) stack.lastChild.remove();
    }
    var site = $('.logger__site b').textContent, pics = $$('[data-pick] img').map(function (i) { return i.getAttribute('src'); });
    entry(211, site, 14, 62, [pics[6], pics[8], pics[0], pics[4]]); entry(212, site, 24, 51, [pics[2], pics[0]]); entry(213, site, 19, 58, [pics[7], pics[3], pics[4]]);
    save.onclick = function () {
      number++; entry(number - 0, site, depth(), mins, $$('[data-pick][aria-pressed=true] img').map(function (i) { return i.getAttribute('src'); }), true);
      said.textContent = said.dataset.text; save.textContent = d.again; tried('log');
      if (matchMedia('(max-width: 1023px)').matches) $('.logger__book').scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
      setTimeout(function () { $$('[data-pick]').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); }); save.textContent = d.save; }, 2600);
    };
    number = 213;
  })();

  /* 3. Play the dive back. */
  (function () {
    var box = $('[data-replay]'), chart = $('[data-chart]'), scrub = $('[data-scrub]'), shots = $$('[data-shot]'), pins = $$('[data-pins] img'), MAX = 29, MIN = 52, W = 1200, H = 260;
    var key = [[0, 0], [2, 7], [6, 12], [9, 13], [13, 24], [17, 27.6], [21, 26.5], [25, 21], [29, 19], [33, 16.5], [38, 12], [42, 9], [45, 5.2], [49, 5], [50.5, 3], [52, 0]];
    var at = function (m) { for (var i = 1; i < key.length; i++) if (m <= key[i][0]) { var t = (m - key[i - 1][0]) / (key[i][0] - key[i - 1][0]), s = t * t * (3 - 2 * t); return mix(key[i - 1][1], key[i][1], s) + (m > 6 && m < 44 ? Math.sin(m * 2.1) * 0.35 + Math.sin(m * 4.7) * 0.2 : 0); } return 0; };
    var y = function (d) { return (8 + d / MAX * (H - 16)) / H; }, path = 'M';
    for (var m = 0; m <= MIN; m += 0.25) path += (m ? 'L' : '') + (m / MIN * W).toFixed(1) + ' ' + (y(at(m)) * H).toFixed(1);
    $('[data-line]').setAttribute('d', path); $('[data-area]').setAttribute('d', path + 'L' + W + ' 0L0 0Z');
    var when = [8, 17, 27, 36, 47], now = 0, hands = false;
    pins.forEach(function (p, i) { p.style.setProperty('--x', when[i] / MIN); p.style.setProperty('--y', y(at(when[i])) - 0.0); });
    var dot = $('[data-dot]'), T = $('[data-now-time]'), D = $('[data-now-depth]'), C = $('[data-now-temp]');
    function show(m) {
      now = m; var d = at(m), best = 0; when.forEach(function (w, i) { if (Math.abs(w - m) < Math.abs(when[best] - m)) best = i; });
      dot.style.setProperty('--x', m / MIN); dot.style.setProperty('--y', y(d)); T.textContent = Math.round(m); D.textContent = Math.max(0, d).toFixed(1) + ' m'; C.textContent = Math.round(28 - d * 0.1) + ' °C';
      shots.forEach(function (s, i) { s.classList.toggle('is-on', i === best); }); pins.forEach(function (p, i) { p.classList.toggle('is-on', i === best); });
      scrub.setAttribute('aria-valuetext', Math.round(m) + ' min, ' + d.toFixed(1) + ' m');
    }
    scrub.addEventListener('input', function () { hands = true; tried('replay'); show(scrub.value / 1000 * MIN); });
    chart.addEventListener('pointermove', function (e) { if (e.pointerType !== 'mouse') return; hands = true; tried('replay'); var r = chart.getBoundingClientRect(); show(clamp((e.clientX - r.left) / r.width, 0, 1) * MIN); });
    show(8);
    // Until someone takes over, it plays by itself.
    var seen = false, last = 0; watch(box, function (on) { if (on && !seen && !calm && !hands) { last = 0; requestAnimationFrame(play); } seen = on; });
    function play(t) { if (hands || !seen) return; if (last) show((now + (t - last) / 1000 * 1.5) % MIN); last = t; requestAnimationFrame(play); }
  })();

  /* Colour: the app's own correction (DiveloreCore ColourFix), as one colour matrix. */
  function colourFix(px) {
    var n = px.length / 4, r = 0, g = 0, b = 0, i, k;
    for (i = 0; i < px.length; i += 4) { r += px[i]; g += px[i + 1]; b += px[i + 2]; }
    r /= n * 255; g /= n * 255; b /= n * 255;
    var top = Math.max(g, b), water = top > 0 ? clamp(((top - r) / top - 0.1) / 0.3, 0, 1) : 0, m = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    if (water > 0) {
      if (g > r) { var target = r + water * 0.8 * ((g + b) / 2 - r), own = clamp((g - target) / (g - r), 0.3, 1); m[0] = [own, 1 - own, 0]; }
      var keep = clamp(1 - water * 0.6, 0, 1); if (b > g) m[2] = [0, 1 - keep, keep]; else if (g > b) m[1] = [0, keep, 1 - keep];
      var s = 1 + water * 0.2, L = [0.2126, 0.7152, 0.0722];
      m = [0, 1, 2].map(function (row) { return [0, 1, 2].map(function (col) { return [0, 1, 2].reduce(function (sum, q) { return sum + ((1 - s) * L[q] + (row === q ? s : 0)) * m[q][col]; }, 0); }); });
    }
    var hist = new Uint32Array(256);
    for (i = 0; i < px.length; i += 4) for (k = 0; k < 3; k++) hist[clamp(Math.round(m[k][0] * px[i] + m[k][1] * px[i + 1] + m[k][2] * px[i + 2]), 0, 255)]++;
    var cut = Math.floor(n * 3 * 0.005), lo = 0, hi = 255, c = 0;
    for (i = 0; i < 256; i++) { c += hist[i]; if (c > cut) { lo = i; break; } } c = 0;
    for (i = 255; i >= 0; i--) { c += hist[i]; if (c > cut) { hi = i; break; } }
    var low = lo / 255, range = (hi - lo) / 255, tight = 40 / 255; if (range < tight) { low = clamp(low + range / 2 - tight / 2, 0, 1 - tight); range = tight; }
    return m.map(function (row) { return row.map(function (v) { return v / range; }).concat([0, -low / range]); });
  }
  (function () {
    var box = $('[data-fix]'), out = $('[data-fix-matrix]'), pics = $$('[data-fix-img]'), strength = $('[data-fix-strength]'), cut = $('[data-fix-cut]'), full = null, url;
    var apply = function () { if (!full) return; var s = strength.value / 100; out.setAttribute('values', full.map(function (row, i) { return row.map(function (v, j) { var id = i === j ? 1 : 0; return (id + (v - id) * s).toFixed(4); }).join(' '); }).join(' ') + ' 0 0 0 1 0'); };
    var use = function (src, done) {
      var im = new Image(); im.onload = function () {
        if (done) done();
        var c = document.createElement('canvas'), k = 256 / Math.max(im.naturalWidth, im.naturalHeight); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
        var x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, c.width, c.height); full = colourFix(x.getImageData(0, 0, c.width, c.height).data);
        pics.forEach(function (p) { p.src = src; }); box.style.aspectRatio = clamp(im.naturalWidth / im.naturalHeight, 0.8, 1.6); apply();
      }; im.src = src;
    };
    cut.addEventListener('input', function () { box.style.setProperty('--cut', cut.value + '%'); tried('colour'); });
    strength.addEventListener('input', apply);
    $$('[data-fix-photo]').forEach(function (b) { b.onclick = function () { $$('[data-fix-photo]').forEach(function (o) { o.setAttribute('aria-pressed', o === b); }); use(b.dataset.fixPhoto); tried('colour'); }; });
    $('[data-fix-own]').addEventListener('change', function (e) { var f = e.target.files[0]; if (!f) return; var next = URL.createObjectURL(f);
      // A file the browser can't show as a picture changes nothing.
      use(next, function () { if (url) URL.revokeObjectURL(url); url = next; $$('[data-fix-photo]').forEach(function (o) { o.setAttribute('aria-pressed', 'false'); }); tried('own_photo'); }); });
    near(box, function () { use($('[data-fix-photo]').dataset.fixPhoto); });
  })();

  /* 4. The globe: dots of land, and every dive site OpenStreetMap knows. */
  (function () {
    var cv = $('[data-globe]'), x = cv.getContext('2d'), btn = $('[data-globe-play]'), label = $('span', btn), now = $('[data-globe-now]'), names = cv.dataset.stops.split('|');
    var trip = [[52.56, -1.27, 34], [28.49, 34.51, 71], [25.07, 34.9, 126], [19.64, -156, 158], [4.11, 118.63, 189], [7.13, 134.22, 214]];
    var land = [], sites = [], lon = -34, lat = 22, spin = 5, tilt = 22, size = 0, dpr = 1, on = false, playing = 0, last = 0, held = null, dives = 0;
    var ball = function (la, lo) { var a = la * Math.PI / 180, b = lo * Math.PI / 180; return [Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b)]; };
    var stops = trip.map(function (t) { return ball(t[0], t[1]); });
    var fit = function () { dpr = Math.min(devicePixelRatio || 1, 2); size = cv.clientWidth; cv.width = cv.height = Math.round(size * dpr); if (!on) draw(0); };
    function draw(t) {
      if (!size) return; var R = size * 0.42, c = size / 2, a = lon * Math.PI / 180, b = lat * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      var turn = function (p) { var X = p[0] * ca - p[2] * sa, Z = p[0] * sa + p[2] * ca; return [c + X * R, c - (p[1] * cb - Z * sb) * R, p[1] * sb + Z * cb]; };
      x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, size, size);
      var g = x.createRadialGradient(c, c, R * 0.9, c, c, R * 1.17); g.addColorStop(0, 'rgba(86,196,232,.38)'); g.addColorStop(1, 'rgba(86,196,232,0)'); x.fillStyle = g; x.fillRect(0, 0, size, size);
      g = x.createRadialGradient(c - R * 0.35, c - R * 0.45, R * 0.05, c, c, R); g.addColorStop(0, '#1C82C8'); g.addColorStop(0.6, '#0B4787'); g.addColorStop(1, '#052449'); x.fillStyle = g; x.beginPath(); x.arc(c, c, R, 0, 7); x.fill();
      var i, p, s = R * 0.0125;
      for (i = 0; i < land.length; i++) { p = turn(land[i]); if (p[2] < 0.02) continue; x.fillStyle = 'rgba(196,240,240,' + (0.16 + p[2] * 0.5).toFixed(2) + ')'; var q = s * (0.55 + p[2] * 0.6); x.beginPath(); x.arc(p[0], p[1], q, 0, 7); x.fill(); }
      for (i = 0; i < sites.length; i++) { p = turn(sites[i]); if (p[2] < 0.02) continue; var tw = 0.75 + 0.25 * Math.sin(t / 700 + i); x.fillStyle = 'rgba(255,214,74,' + (0.12 * p[2]).toFixed(2) + ')'; x.fillRect(p[0] - s * 1.3, p[1] - s * 1.3, s * 2.6, s * 2.6); x.fillStyle = 'rgba(255,222,108,' + ((0.35 + p[2] * 0.6) * tw).toFixed(2) + ')'; x.beginPath(); x.arc(p[0], p[1], s * 0.62, 0, 7); x.fill(); }
      if (playing) {
        var f = Math.min(playing / 2.2, trip.length - 1), leg = Math.floor(f), u = f - leg;
        x.lineWidth = Math.max(2.5, R * 0.011); x.lineCap = 'round'; x.strokeStyle = '#fff';
        for (i = 0; i <= Math.min(leg, trip.length - 2); i++) {
          var A = stops[i], B = stops[i + 1], end = i < leg ? 1 : clamp((u - 0.25) / 0.6, 0, 1), dot = clamp(A[0] * B[0] + A[1] * B[1] + A[2] * B[2], -1, 1), w = Math.acos(dot), pen = false; x.beginPath();
          for (var k = 0; k <= 40 * end; k++) { var v = k / 40, m = Math.sin((1 - v) * w) / Math.sin(w), n = Math.sin(v * w) / Math.sin(w), up = 1 + Math.sin(v * Math.PI) * w * 0.12; p = turn([(A[0] * m + B[0] * n) * up, (A[1] * m + B[1] * n) * up, (A[2] * m + B[2] * n) * up]); if (p[2] < -0.05) { pen = false; continue; } if (pen) x.lineTo(p[0], p[1]); else x.moveTo(p[0], p[1]); pen = true; }
          x.stroke();
        }
        for (i = 0; i <= Math.min(trip.length - 1, u > 0.85 ? leg + 1 : leg); i++) { p = turn(stops[i]); if (p[2] < 0) continue; x.fillStyle = '#E2574C'; x.beginPath(); x.arc(p[0], p[1], R * 0.03, 0, 7); x.fill(); x.lineWidth = R * 0.011; x.strokeStyle = '#fff'; x.stroke(); }
      }
    }
    function step(t) {
      if (!on) return; var dt = last ? Math.min(0.05, (t - last) / 1000) : 0; last = t;
      if (playing) {
        playing += dt; var f = Math.min(playing / 2.2, trip.length - 1), i = Math.floor(f), u = clamp((f - i - 0.2) / 0.7, 0, 1), s = u * u * (3 - 2 * u), a = trip[i], b = trip[Math.min(i + 1, trip.length - 1)], dl = ((b[1] - a[1] + 540) % 360) - 180;
        var gl = a[1] + dl * s, ease = Math.min(1, dt * 4); lon += (((gl - lon + 540) % 360) - 180) * ease; lat += (mix(a[0], b[0], s) * 0.7 - lat) * ease;
        var n = Math.round(mix(a[2], b[2], s)), at = u > 0.6 ? Math.min(i + 1, trip.length - 1) : i; if (n !== dives) { dives = n; now.innerHTML = '<b></b><span></span>'; now.firstChild.textContent = now.dataset.dives.replace('{n}', n); now.lastChild.textContent = names[at]; }
        if (playing / 2.2 > trip.length + 0.6) stop();
      } else if (!held) { spin += (5 - spin) * Math.min(1, dt); lon += spin * dt * (calm ? 0 : 1); lat += (tilt - lat) * Math.min(1, dt * 0.6); }
      draw(t); requestAnimationFrame(step);
    }
    var stop = function () { playing = 0; label.textContent = btn.dataset.play; };
    btn.onclick = function () { if (playing) return stop(); playing = 0.01; dives = 0; label.textContent = btn.dataset.stop; tried('journey');
      cv.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }); }; // On a phone it may still be below the button
    cv.addEventListener('pointerdown', function (e) { cv.setPointerCapture(e.pointerId); held = [e.clientX, e.clientY]; stop(); });
    cv.addEventListener('pointermove', function (e) { if (!held) return; var k = 100 / size, dx = (e.clientX - held[0]) * k; lon -= dx; lat = clamp(lat + (e.clientY - held[1]) * k, -70, 70); spin = clamp(-dx * 40, -160, 160); held = [e.clientX, e.clientY]; });
    ['pointerup', 'pointercancel'].forEach(function (n) { cv.addEventListener(n, function () { held = null; tilt = lat; }); });
    near(cv, function () { fetch('/assets/data/globe.json').then(function (r) { return r.json(); }).catch(function () { return { land: [], sites: [] }; }).then(function (d) { for (var i = 0; i < d.land.length; i += 2) land.push(ball(d.land[i + 1], d.land[i])); for (i = 0; i < d.sites.length; i += 2) sites.push(ball(d.sites[i + 1] / 10, d.sites[i] / 10)); fit(); }); });
    addEventListener('resize', fit); watch(cv, function (v) { if (v && !on) { on = true; last = 0; requestAnimationFrame(step); } on = v; });
  })();

  /* 5. The torch. What it rests on is found. */
  (function () {
    var box = $('[data-torch]'), all = $$('[data-dark]', box), score = $('[data-torch-score]'), medal = $('[data-medal]'), beam = [0.62, 0.46], to = beam.slice(), on = false, touched = false, mouse = null, t = 0;
    all.forEach(function (li, i) { li.style.setProperty('--i', i); li.held = 0; });
    var tell = function () { var n = $$('.is-lit', box).length; score.textContent = box.dataset.found.replace('{n}', n).replace('{x}', all.length); if (n === all.length && medal.hidden) { medal.hidden = false; tried('torch_all'); } };
    var aim = function (e) { var r = box.getBoundingClientRect(); to = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; touched = true; };
    // A mouse carries the light with it, over the edge and while the page scrolls under it. A finger puts it down.
    addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') mouse = e; }, { passive: true });
    box.addEventListener('pointermove', aim, { passive: true }); box.addEventListener('pointerdown', aim, { passive: true });
    box.addEventListener('touchmove', function (e) { aim(e.touches[0]); }, { passive: true });
    $('[data-torch-all]').onclick = function () { all.forEach(function (li) { li.classList.add('is-lit'); }); tell(); };
    tell(); watch(box, function (v) { if (v && !on) { on = true; requestAnimationFrame(step); } on = v; });
    var last = 0;
    function step(now) {
      if (!on) return; var dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      var r = box.getBoundingClientRect(), reach = clamp(r.width * 0.17, 170, 290) * 0.62;
      if (mouse && on) { to = [(mouse.clientX - r.left) / r.width, clamp((mouse.clientY - r.top) / r.height, -240 / r.height, 1 + 240 / r.height)]; if (mouse.clientY > r.top && mouse.clientY < r.bottom) touched = true; }
      if (!touched && !mouse && !calm) to = [0.5 + Math.sin(t * 0.42) * 0.36, clamp((innerHeight * 0.55 - r.top) / r.height + Math.sin(t * 0.77) * 0.16, 0.12, 0.94)];
      beam[0] += (to[0] - beam[0]) * Math.min(1, dt * 7); beam[1] += (to[1] - beam[1]) * Math.min(1, dt * 7);
      box.style.setProperty('--mx', (beam[0] * 100).toFixed(2) + '%'); box.style.setProperty('--my', (beam[1] * r.height).toFixed(1) + 'px');
      all.forEach(function (li) {
        if (li.classList.contains('is-lit')) return; var w = li.offsetWidth / 2, h = li.offsetHeight / 2, d = Math.hypot(beam[0] * r.width - li.offsetLeft - w, beam[1] * r.height - li.offsetTop - h), hit = d < reach + Math.min(w, h) * 0.8;
        li.classList.toggle('is-near', hit); li.held = hit ? li.held + dt : 0; if (li.held > (touched ? 0.38 : 0.7) && (touched || $$('.is-lit', box).length < 3)) { li.classList.add('is-lit'); if (touched) tried('torch'); tell(); }
      });
      requestAnimationFrame(step);
    }
  })();

  /* 6. The signal quiz, the planner. */
  (function () {
    var box = $('[data-quiz]'), video = $('[data-quiz-video]'), answers = $('[data-quiz-answers]'), said = $('[data-quiz-said]'), names = JSON.parse($('[data-quiz-words]').textContent);
    var order = ['turtle', 'ok', 'lowAir', 'shark', 'safetyStop', 'octopus', 'ears', 'lookAtMe', 'outOfAir', 'moray', 'halfTank', 'lionfish'].filter(function (k) { return names[k]; }), ids = Object.keys(names), at = -1;
    function next(quiet) {
      at = (at + 1) % order.length; var id = order[at], others = ids.filter(function (k) { return k !== id; }).sort(function () { return Math.random() - 0.5; }).slice(0, 3);
      video.poster = '/assets/signals/' + id + '.webp'; video.src = '/assets/signals/' + id + '.mp4'; if (!calm && !quiet) video.play().catch(function () {});
      said.textContent = ''; answers.textContent = '';
      others.concat(id).sort(function () { return Math.random() - 0.5; }).forEach(function (k) {
        var b = document.createElement('button'); b.type = 'button'; b.textContent = names[k];
        b.onclick = function () { var ok = k === id; b.classList.add(ok ? 'is-right' : 'is-wrong'); if (ok) $$('button', answers).forEach(function (o) { o.disabled = true; }); said.textContent = (ok ? box.dataset.right : box.dataset.wrong).replace('{x}', names[k]); tried('signals'); };
        answers.append(b);
      });
    }
    $('[data-quiz-next]').onclick = function () { next(); };
    near(box, function () { next(true); if (calm) video.controls = true; }); watch(box, function (v) { if (!video.src) return; if (v && !calm) video.play().catch(function () {}); else video.pause(); });
  })();
  /* No-stop time from the app's planner: Bühlmann ZHL-16C at 85% of the limits, sea level, salt water. */
  function noStop(depth, o2) {
    var H = [5, 8, 12.5, 18.5, 27, 38.3, 54.3, 77, 109, 146, 187, 239, 305, 390, 498, 635], A = [1.1696, 1, 0.8618, 0.7562, 0.62, 0.5043, 0.441, 0.4, 0.375, 0.35, 0.3295, 0.3065, 0.2835, 0.261, 0.248, 0.2327], B = [0.5578, 0.6514, 0.7222, 0.7825, 0.8126, 0.8434, 0.8693, 0.891, 0.9092, 0.9222, 0.9319, 0.9403, 0.9477, 0.9544, 0.9602, 0.9653];
    var P = 1.01325, gf = 0.85, amb = P + depth / 10.0 * 1.0052, insp = (amb - 0.0627) * (1 - o2), start = (P - 0.0627) * 0.7902, best = 999;
    H.forEach(function (h, i) { var ok = P * (gf / B[i] - gf + 1) + A[i] * gf; if (insp <= ok) return; best = Math.min(best, -Math.log((ok - insp) / (start - insp)) / (Math.LN2 / h)); });
    return { min: Math.floor(best), ppo2: amb * o2 };
  }
  window.noStop = noStop;
  (function () {
    var box = $('[data-planner]'), T = $('[data-planner-time]'), U = $('[data-planner-unit]'), L = $('[data-planner-label]'), label = L.textContent, o2 = 0.21, depth = 18, ready = false;
    var show = function () { var r = noStop(depth, o2), deep = r.ppo2 > 1.4; T.textContent = deep ? '–' : r.min > 200 ? '200+' : r.min; U.hidden = deep; L.textContent = deep ? box.dataset.deep : label; if (ready) tried('planner'); };
    marker($('[data-planner-water]'), $('[data-planner-float]'), 6, 42, function (v) { depth = v; show(); });
    $$('[data-o2]', box).forEach(function (b) { b.onclick = function () { $$('[data-o2]', box).forEach(function (o) { o.setAttribute('aria-pressed', o === b); }); o2 = +b.dataset.o2; show(); }; }); ready = true;
  })();

  /* 7. Devices. */
  $$('[data-view]').forEach(function (b) { b.onclick = function () { $$('[data-view]').forEach(function (o) { o.setAttribute('aria-pressed', o === b); }); $$('[data-set]').forEach(function (s) { s.classList.toggle('is-on', s.dataset.set === b.dataset.view); }); tried('devices'); }; });

  /* 8. The tiles. */
  (function () {
    var out = $('[data-ask-out]'), qs = $$('[data-ask] button'), timer; if (qs[0]) qs[0].classList.add('is-on');
    qs.forEach(function (b) { b.onclick = function () { qs.forEach(function (o) { o.classList.toggle('is-on', o === b); }); clearInterval(timer); var s = b.dataset.a, n = 0; tried('ask'); if (calm) { out.textContent = s; return; } out.textContent = ''; timer = setInterval(function () { n += 2; out.textContent = s.slice(0, n); if (n >= s.length) clearInterval(timer); }, 22); }; });
    var fan = $('[data-fan]'), cards = $$('.cert', fan);
    var lay = function (away) { cards.forEach(function (c, i) { c.tabIndex = i ? -1 : 0; if (c === away) return; c.style.setProperty('--k', i); c.style.setProperty('--o', Math.min(i, 3)); c.style.opacity = i > 3 ? 0 : ''; }); };
    /* The front card flies off and lands at the back. Its place in the pile changes at once, so quick clicks never lose one. */
    cards.forEach(function (c) { c.onclick = function () {
      var f = cards.shift(), held = document.activeElement === f; cards.push(f); f.classList.add('is-out'); tried('cards'); lay(f);
      if (held) cards[0].focus({ preventScroll: true });
      setTimeout(function () { f.classList.remove('is-out'); lay(); }, calm ? 0 : 320);
    }; });
    lay();
  })();
})();
