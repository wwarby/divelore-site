/* /sea-life/: the explorer. Search, colours, kinds and order over the whole list, drawn a page at a
   time, and an animal's own window (#<id>), where it swims beside its facts. */
(function () {
  'use strict';
  var $ = function (s, el) { return (el || document).querySelector(s); }, doc = document.documentElement, locale = doc.dataset.locale || 'en';
  var W = JSON.parse($('#sealife-words').textContent), C = window.catalogue, box = $('[data-sealife]'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var grid = $('[data-grid]'), more = $('[data-more]'), count = $('[data-n]'), reset = $('[data-reset]'), q = $('[data-q]'), group = $('[data-group]'), sort = $('[data-sort]'), dots = $('[data-colours]');
  var ID = 0, NAME = 1, SCI = 2, FAMILY = 3, GROUP = 4, SHAPE = 6, SIZE = 8, DEPTH = 9, DANGER = 10, NAMES = 11, PAGE = 48;
  var list = [], drawn = 0, colours = [], byId = Object.create(null), tried = false;
  var HEX = { black: '#0B1220', white: '#fff', grey: '#9AA7B4', yellow: '#FFD23F', orange: '#FF8A2B', red: '#E0362F', pink: '#FF8FB8', purple: '#8A4FD0', blue: '#2E7BFF', green: '#2FB36B', brown: '#8A5A34' };
  // Sightings count beach walks too: shells picked up on the sand wait behind animals met underwater.
  var SHELLS = { bivalve: 9, snail: 4, chiton: 6 };
  var num = function (n) { return n.toLocaleString(locale); };
  var len = function (cm) { return cm >= 100 ? num(Math.round(cm / 10) / 10) + ' m' : num(cm) + ' cm'; };

  function tile(r, i) {
    var li = document.createElement('li'), a = document.createElement('a'), img = document.createElement('img'), s = document.createElement('span');
    li.className = 'pop'; li.style.setProperty('--i', i % PAGE % 16); a.href = '#' + r[ID]; img.src = C.picture(r); img.alt = ''; img.loading = 'lazy'; img.width = 320; img.height = Math.round(320 / (r[SHAPE] || 1.5)); s.textContent = r[NAME];
    a.append(img, s); li.append(a); return li;
  }
  function draw() { var f = document.createDocumentFragment(); list.slice(drawn, drawn + PAGE).forEach(function (r, i) { f.append(tile(r, i)); }); drawn += PAGE; grid.append(f); if (window.sea) window.sea.measure(); }
  function run() {
    list = C.search({ text: q.value, group: group.value, colours: colours });
    var how = +sort.value, by = { 1: function (a, b) { return a[NAME].localeCompare(b[NAME], locale); }, 2: function (a, b) { return (b[SIZE] || 0) - (a[SIZE] || 0); }, 3: function (a, b) { return (a[SIZE] || 1e6) - (b[SIZE] || 1e6); } }[how];
    if (by) list.sort(by);
    else if (!q.value && !group.value) list = list.map(function (r, i) { return [i * (SHELLS[C.data().groups[r[GROUP]]] || 1), r]; }).sort(function (a, b) { return a[0] - b[0]; }).map(function (x) { return x[1]; });
    grid.textContent = ''; drawn = 0; draw();
    count.textContent = list.length ? box.dataset.count.replace('{n}', num(list.length)) : box.dataset.none;
    reset.hidden = !(q.value || group.value || colours.length);
  }
  function use() { if (!tried && window.usage) { tried = true; window.usage.track('demo_used', { demo: 'sealife' }); } }
  var bar = $('[data-bar]'), timer;
  var stick = function () { bar.style.setProperty('--stuck', bar.getBoundingClientRect().top < 86 ? 1 : 0); };
  addEventListener('scroll', stick, { passive: true }); stick();
  function changed() { use(); run(); var top = grid.getBoundingClientRect().top + scrollY - bar.offsetHeight - 110; if (scrollY > top) scrollTo({ top: top, behavior: 'instant' }); }

  C.load().then(function (d) {
    d.rows.forEach(function (r) { byId[r[ID]] = r; });
    d.colours.forEach(function (c, i) {
      var b = document.createElement('button'); b.type = 'button'; b.style.setProperty('--c', HEX[c]); if (/white|yellow|pink|orange|grey|green/.test(c)) b.style.setProperty('--on', '#06213F'); b.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-label', W.colours[c]); b.title = W.colours[c];
      b.onclick = function () { var at = colours.indexOf(i); if (at < 0) colours.push(i); else colours.splice(at, 1); b.setAttribute('aria-pressed', at < 0); changed(); };
      dots.append(b);
    });
    var ask = new URLSearchParams(location.search).get('q'); if (ask) q.value = ask;
    run(); route();
    q.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(changed, 90); });
    group.onchange = sort.onchange = changed;
    reset.onclick = function () { q.value = group.value = ''; sort.value = '0'; colours = []; [].forEach.call(dots.children, function (b) { b.setAttribute('aria-pressed', 'false'); }); changed(); q.focus(); };
    $('[data-surprise]').onclick = function () { use(); location.hash = d.rows[Math.floor(Math.random() * Math.min(900, d.rows.length))][ID]; };
    new IntersectionObserver(function (l) { if (l[0].isIntersecting && drawn && drawn < list.length) { draw(); this.unobserve(more); this.observe(more); } }, { rootMargin: '900px' }).observe(more);
    addEventListener('hashchange', route);
  }).catch(function () { count.textContent = box.dataset.offline; });

  /* One animal's window. */
  var fish = $('[data-fish]'), cv = $('[data-aquarium]'), g = cv.getContext('2d'), stage = $('[data-stage]'), facts = $('[data-facts]'), map = $('[data-map]'), land = null, now = null, pic = null, came = false, from = null, enter = 0;
  function route() {
    var r = byId[location.hash.slice(1)];
    if (!r) { if (fish.open) fish.close(); return; }
    if (!fish.open) { from = document.activeElement; fish.showModal(); facts.focus({ preventScroll: true }); doc.style.overflow = 'hidden'; requestAnimationFrame(frame); }
    fill(r);
  }
  function leave() { doc.style.overflow = ''; now = null; if (byId[location.hash.slice(1)]) history.replaceState(null, '', location.pathname + location.search); if (from && from.focus) from.focus({ preventScroll: true }); }
  fish.addEventListener('close', leave);
  fish.addEventListener('click', function (e) { if (e.target === fish) fish.close(); });
  $('[data-close]', fish).onclick = function () { fish.close(); };
  function step(by) { var at = list.indexOf(now); var r = list[(at + by + list.length) % list.length] || list[0]; if (r) { came = by; history.replaceState(null, '', '#' + r[ID]); fill(r); } }
  $('[data-next]').onclick = function () { step(1); }; $('[data-prev]').onclick = function () { step(-1); };
  fish.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); });
  var x0 = null; stage.addEventListener('pointerdown', function (e) { x0 = e.clientX; }); stage.addEventListener('pointerup', function (e) { if (x0 !== null && Math.abs(e.clientX - x0) > 60) step(e.clientX < x0 ? 1 : -1); x0 = null; });

  function show(small, big) {
    var a = new Image(), b = new Image(), who = now; a.onload = function () { if (who === now && !(pic && pic.big)) pic = { img: a }; }; pic = null; enter = 0; a.src = small;
    b.onload = function () { if (who === now) pic = { img: b, big: true }; }; b.src = 'https://api.divelore.app/v1/species/cutouts/' + big;
  }
  /* The fact tiles: each shows only when it has something to say. */
  var LIMIT = 40, HOTTEST = 35;
  function fact(name, words) { var el = $('[data-tile=' + name + ']'), p = $('p', el); el.hidden = !words; if (words) p.textContent = p.dataset.text ? p.dataset.text.replace('{n}', words) : words; return el; }
  function gauge(depth) {
    var el = fact('depth', depth && num(depth[0]) + '–' + num(depth[1]) + ' m'); if (!depth) return;
    var box = $('[data-gauge]'), to = depth[1], floor = Math.max(LIMIT, to), step = [10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000].filter(function (s) { return floor / s <= 4.2; })[0] || 2500, bar = $('b', box) || document.createElement('b');
    box.textContent = ''; for (var m = step; m <= floor; m += step) { var i = document.createElement('i'); i.dataset.m = num(m); i.style.setProperty('--at', m / floor * 100); box.append(i); }
    bar.style.setProperty('--from', depth[0] / floor * 100); bar.style.setProperty('--to', to / floor * 100); box.append(bar);
  }
  function warmth(temp) { fact('water', temp && temp[0] + '–' + temp[1] + ' °C'); if (temp) { var b = $('[data-warm] b'); b.style.setProperty('--from', 100 - Math.min(HOTTEST, temp[1]) / HOTTEST * 100); b.style.setProperty('--to', 100 - Math.max(0, temp[0]) / HOTTEST * 100); } }
  function redlist(code, year) {
    fact('status', code && W.iucn[code]); if (!code) return;
    [].forEach.call($('[data-redlist]').children, function (s) { s.classList.toggle('is-on', s.dataset.code === code); });
    var note = $('[data-status-note]'); $('[data-status-name]').textContent = W.iucn[code]; note.textContent = (W.note[code] || '') + (year ? ' ' + note.dataset.assessed.replace('{y}', year) : '');
  }
  var tag = function (t, kind) { var s = document.createElement('span'); s.textContent = t; s.className = kind || ''; return s; };
  var said = function (keys, words) { return (keys || []).map(function (k) { return words[k]; }).filter(Boolean).join(', '); };

  function fill(r) {
    now = r; facts.scrollTop = 0; use(); var file = C.picture(r).split('/').pop();
    show(C.picture(r), file); cv.setAttribute('aria-label', r[NAME]);
    $('[data-name]').textContent = r[NAME]; $('[data-sci]').textContent = r[SCI] + (r[FAMILY] ? ' · ' + r[FAMILY] : '');
    var also = $('[data-also]'), names = r[NAMES] || []; also.textContent = names.slice(0, 4).join(' · '); also.hidden = !names.length;
    var kind = C.data().groups[r[GROUP]], tags = $('[data-tags]'); tags.textContent = ''; if (W.kinds[kind]) tags.append(tag(W.kinds[kind]));
    var cm = r[SIZE], sr = $('[data-size-row]'); sr.hidden = !cm;
    if (cm) {
      var hand = cm < 45, scale = $('[data-scale]'), sp = $('[data-scale-pic]'), words = $('[data-scale-words]'), other = hand ? 18 : 190, wide = scale.clientWidth || 380;
      // Both drawn to one scale, the pair filling the row. A tall animal is measured along its height.
      var shape = r[SHAPE] || 1.5, w = shape >= 1 ? cm : cm * shape, h = w / shape, oW = hand ? 16 : 190, oH = hand ? 18 : 63, k = Math.min((wide - 26) / (w + oW), 190 / Math.max(h, oH)), old = scale.querySelector(hand ? '.scale__hand' : '.scale__diver');
      $('[data-size]').textContent = len(cm); scale.dataset.with = hand ? 'hand' : 'diver'; old.style.width = oW * k + 'px'; sp.src = C.picture(r); sp.style.width = Math.max(4, w * k) + 'px'; words.textContent = hand ? words.dataset.hand : words.dataset.diver;
    }
    gauge(r[DEPTH] && r[DEPTH].length ? r[DEPTH] : null); fact('seen', num(C.data().rows.indexOf(r) + 1)); ['habitat', 'diet', 'life', 'danger', 'status', 'water'].forEach(function (k) { fact(k); });
    var look = $('[data-look]'), wiki = $('[data-wiki]'); look.hidden = wiki.hidden = true;
    var looks = $('[data-looks]'); looks.textContent = ''; $('[data-range-row]').hidden = $('[data-names-row]').hidden = true; $('[data-credit]').textContent = '';
    C.detail(r[ID]).catch(function () { return null; }).then(function (d) {
      if (now !== r || !d) return; // Without a signal, what the list knows is enough
      warmth(d.temp); fact('habitat', said(d.hab, W.hab)); fact('diet', said(d.diet, W.diets)); fact('danger', said(d.danger, W.danger)); fact('life', d.life && num(d.life)); $('[data-tile=seen]').classList.toggle('is-wide', !d.life);
      redlist(W.iucn[d.status] && d.status, d.assessed);
      if (d.wiki) { wiki.hidden = false; wiki.href = 'https://en.wikipedia.org/wiki/' + encodeURIComponent(d.wiki); }
      if (d.looks && d.looks.length) {
        var pick = function (label, small, big, words) { var b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = label; b.setAttribute('aria-pressed', !looks.children.length); b.onclick = function () { [].forEach.call(looks.children, function (o) { o.setAttribute('aria-pressed', o === b); }); show(small, big); look.hidden = !words || locale.slice(0, 2) !== 'en'; look.textContent = words || ''; }; looks.append(b); };
        pick(r[NAME], C.picture(r), file); d.looks.forEach(function (l) { if (W.look[l[0]]) pick(W.look[l[0]], 'https://api.divelore.app/v1/species/cutouts/' + l[1], l[1], l[2]); });
      }
      if (d.dots && d.dots.length) { $('[data-range-row]').hidden = false; range(d.dots); }
      var codes = Object.keys(d.names || {}).filter(function (c, i, a) { return (c !== 'zh' || a.indexOf('zh-hans') < 0) && tongue(c); }); $('[data-names-row]').hidden = !codes.length;
      if (codes.length) {
        var ul = $('[data-names]'), all = $('[data-names-more]'); ul.textContent = '';
        var big = ['ja', 'es', 'fr', 'de', 'zh-hans', 'zh', 'it', 'pt', 'id', 'th', 'ko', 'ar', 'nl', 'hi']; codes.sort(function (a, b) { var i = big.indexOf(a), j = big.indexOf(b); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j) || (a < b ? -1 : 1); });
        codes.forEach(function (c, i) { var li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span'); b.textContent = d.names[c]; b.lang = c; b.dir = 'auto'; s.textContent = tongue(c); li.append(b, s); li.hidden = i > 5; ul.append(li); });
        all.hidden = codes.length <= 6; all.dataset.text = all.dataset.text || all.textContent; all.textContent = all.dataset.text.replace('{n}', num(codes.length)); all.onclick = function () { [].forEach.call(ul.children, function (li) { li.hidden = false; }); all.hidden = true; };
      }
      var cr = $('[data-credit]'); cr.textContent = '';
      if (d.by) { var parts = cr.dataset.photo.split('{x}'), a = document.createElement('a'); a.href = d.page; a.rel = 'noopener'; a.textContent = d.by + ', ' + d.lic; cr.append(parts[0], a, parts[1] || ''); } else cr.textContent = cr.dataset.drawing;
    });
  }
  /* A language's name in this page's language, or in English; nothing when the browser knows neither, never its code. */
  var tongues = [locale, 'en'].map(function (l) { try { return new Intl.DisplayNames([l], { type: 'language', fallback: 'none' }); } catch (e) { return null; } });
  function tongue(code) {
    if (code === 'und' || code === 'mis') return '';
    return tongues.reduce(function (name, t) { try { return name || t.of(code) || ''; } catch (e) { return name; } }, '');
  }
  function range(cells) {
    var m = map.getContext('2d'), w = map.width, h = map.height, k = w / 360, top = 80;
    var paint = function () {
      m.clearRect(0, 0, w, h); m.fillStyle = '#B9D8E6'; for (var i = 0; i < land.length; i += 2) { m.beginPath(); m.arc((land[i] + 180) * k, (top - land[i + 1]) * k, 2.5, 0, 7); m.fill(); }
      cells.forEach(function (c) { var x = (c % 120 * 3 + 1.5) * k, y = (top - (90 - Math.floor(c / 120) * 3 - 1.5)) * k; m.fillStyle = 'rgba(10,111,173,.2)'; m.beginPath(); m.arc(x, y, 9, 0, 7); m.fill(); m.fillStyle = '#0A6FAD'; m.beginPath(); m.arc(x, y, 4.2, 0, 7); m.fill(); });
    };
    if (land) return paint(); var who = now;
    fetch('/assets/data/globe.json').then(function (r) { return r.json(); }).then(function (d) { land = d.land; if (who === now) paint(); }).catch(function () { if (who === now) $('[data-range-row]').hidden = true; });
  }
  /* The clipboard, or the old way for a browser that hasn't one or won't let us. */
  function copy(text, near) {
    var old = function () {
      var t = document.createElement('textarea'); t.value = text; t.readOnly = true; t.className = 'visually-hidden';
      near.after(t); t.select(); document.execCommand('copy'); t.remove(); near.focus({ preventScroll: true });
    };
    return navigator.clipboard ? navigator.clipboard.writeText(text).catch(old) : Promise.resolve().then(old);
  }
  $('[data-link]').onclick = function () { var b = this, was = b.dataset.was || (b.dataset.was = b.textContent); copy(location.href.split('?')[0].split('#')[0] + '#' + now[ID], b).then(function () { b.textContent = b.dataset.copied; setTimeout(function () { b.textContent = was; }, 1800); }); };

  /* Swimming: the picture is cut into upright strips and a wave runs down them, wider towards the tail
     (the head is on the left). Animals that sit still just rise and fall. */
  var SWIMS = { fish: 1, shark_ray: 0.8, mammal: 0.7, reptile: 0.45, octopus_squid: 0.6, nudibranch: 0.5, worm: 0.9, comb_jelly: 0.4, flatworm: 1 }, last = 0;
  function frame(ms) {
    if (!fish.open) return;
    requestAnimationFrame(frame); var dt = Math.min(0.05, (ms - last) / 1000); last = ms;
    var dpr = Math.min(2, devicePixelRatio || 1), W0 = stage.clientWidth * dpr, H0 = stage.clientHeight * dpr; if (cv.width !== W0 || cv.height !== H0) { cv.width = W0; cv.height = H0; }
    g.clearRect(0, 0, W0, H0); if (!pic || !now) return;
    enter = calm ? 1 : Math.min(1, enter + dt * 1.5); var ease = 1 - Math.pow(1 - enter, 3), t = calm ? 0 : ms / 1000, img = pic.img, shape = img.naturalWidth / img.naturalHeight, w = Math.min(W0 * 0.8, H0 * 0.62 * shape), h = w / shape;
    var amp = (SWIMS[C.data().groups[now[GROUP]]] || 0) * w * 0.028, x = (W0 - w) / 2 + (1 - ease) * W0 * 0.5 * (came < 0 ? -1 : 1) + Math.sin(t * 0.5) * W0 * 0.012, y = (H0 - h) / 2 + Math.sin(t * 0.9) * H0 * 0.014;
    g.globalAlpha = ease; g.imageSmoothingQuality = 'high'; if (calm) amp = 0;
    if (!amp) { g.drawImage(img, x, y, w, h); return; }
    var n = Math.min(160, Math.round(w / 6)), sw = img.naturalWidth / n, dw = w / n;
    for (var i = 0; i < n; i++) { var u = i / n, dy = Math.sin(u * 5 - t * 3.4) * amp * (0.12 + u * u); g.drawImage(img, i * sw, 0, Math.min(sw + 1, img.naturalWidth - i * sw), img.naturalHeight, x + i * dw, y + dy, dw + 1, h); }
  }
})();
