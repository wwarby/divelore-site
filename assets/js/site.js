/* Every page: the bar, the depth on the rope, languages, the support form, statistics opt-out,
   dates and prices. The sea itself is sea.js; each page's demos are in their own files. */
(function () {
  'use strict';
  var doc = document.documentElement, locale = doc.dataset.locale || doc.lang;
  var each = function (sel, fn) { [].forEach.call(document.querySelectorAll(sel), fn); };

  /* The bar slides away on the way down and returns on the way up. */
  var nav = document.querySelector('[data-nav]'), lastY = scrollY;
  addEventListener('scroll', function () {
    var y = scrollY;
    if (Math.abs(y - lastY) < 6) return;
    nav.classList.toggle('is-away', y > lastY && y > 500 && !menu.classList.contains('is-open'));
    lastY = y;
  }, { passive: true });

  /* Small windows: the menu. */
  var menu = document.getElementById('menu'), open = document.querySelector('[data-menu]');
  var show = function (on) { menu.classList.toggle('is-open', on); open.setAttribute('aria-expanded', on); open.setAttribute('aria-label', on ? open.dataset.close : open.dataset.open); };
  open.addEventListener('click', function () { show(!menu.classList.contains('is-open')); });
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) show(false); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu.classList.contains('is-open')) { show(false); open.focus(); } });
  document.addEventListener('click', function (e) { if (!e.target.closest('[data-nav]')) show(false); });

  /* Links within the page glide. Only these: smooth scrolling for the whole page fights the mouse wheel. */
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#"]:not(.skip)'), to = a && a.hash.length > 1 && document.getElementById(a.hash.slice(1));
    if (!to || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    e.preventDefault(); history.pushState(null, '', a.hash); to.scrollIntoView({ behavior: 'smooth' });
  });

  /* How deep you are. */
  var rope = document.querySelector('[data-float]').parentNode, metres = -1, at = -1;
  if (window.sea) window.sea.onDepth.push(function (d, progress) {
    // The marker goes down the rope with the page; only its number follows the dive up again.
    // The sea says it on every frame, so only a change is written: each write restyles the rope.
    var down = Math.round(Math.min(1, Math.max(0, progress)) * 2000) / 2000;
    if (down !== at) { at = down; rope.style.setProperty('--d', down); }
    rope.classList.toggle('is-light', d < 6.2 && progress > 0.4);
    var m = Math.round(d); if (m === metres) return; metres = m;
    each('[data-depth]', function (el) { el.textContent = m; });
  });

  /* The language menu, and the list at the bottom. The choice is remembered. */
  var speak = function (code) { try { localStorage.setItem('lang', code); } catch (e) { /* private window */ } };
  each('.tongues a', function (a) { a.addEventListener('click', function () { speak(a.dataset.code); }); });
  each('[data-lang-menu]', function (sel) {
    sel.addEventListener('change', function () {
      var o = sel.options[sel.selectedIndex];
      speak(o.dataset.code);
      location.href = o.value + location.hash;
    });
  });

  /* Things that start when they come into view get .is-in. */
  if ('IntersectionObserver' in window) {
    var seen = new IntersectionObserver(function (list) { list.forEach(function (e) { e.target.classList.toggle('is-in', e.isIntersecting); }); }, { threshold: 0.35 });
    each('[data-check]', function (el) { seen.observe(el); });
  }

  /* Support form: posts to the Divelore API, which emails the support inbox. */
  var form = document.querySelector('[data-support]');
  if (form) {
    var status = form.querySelector('[data-status]'), send = form.querySelector('[data-send]');
    var msg = function (k) { var t = form.querySelector('template[data-msg="' + k + '"]'); return t ? t.innerHTML : k; };
    var say = function (k, kind) { status.innerHTML = msg(k); status.className = 'form__status' + (kind ? ' is-' + kind : ''); };
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var data = new FormData(form);
      var message = String(data.get('message') || '').trim(), email = String(data.get('email') || '').trim();
      if (!message && status.classList.contains('is-ok')) return; // The second half of a double click, after a quick reply
      if (message.length < 3) { say('too_short', 'error'); form.message.focus(); return; }
      if (email && !/^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]{2,}$/.test(email)) { say('bad_email', 'error'); form.email.focus(); return; }
      send.disabled = true; say('sending');
      fetch(form.action, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          kind: data.get('kind'), message: message, email: email, website: data.get('website') || '',
          lang: doc.lang, context: location.pathname + ' · ' + navigator.userAgent.slice(0, 160)
        })
      }).then(function (r) {
        if (!r.ok) throw new Error(String(r.status));
        form.reset(); say('sent', 'ok');
        if (window.usage) window.usage.track('form_submit', { form: 'support', outcome: 'sent' });
      }).catch(function () {
        say('failed', 'error');
        if (window.usage) window.usage.track('form_submit', { form: 'support', outcome: 'failed' });
      })
        .then(function () { send.disabled = false; });
    });
  }

  /* Privacy page: stop or restart counting this browser's visits (the usage script keeps the
     choice; it stores a flag only when someone opts out). */
  var opt = document.querySelector('[data-opt]');
  if (opt) {
    var optOut = opt.querySelector('[data-analytics-opt-out]'), optIn = opt.querySelector('[data-analytics-opt-in]');
    var tell = function (out) {
      opt.querySelector('[data-opt-status]').textContent = opt.getAttribute(out ? 'data-not-counted' : 'data-counted');
      optOut.hidden = out; optIn.hidden = !out;
    };
    var isOut = function () { try { return localStorage.getItem('usage-analytics-opt-out') === '1'; } catch (e) { return false; } };
    tell(isOut());
    [optOut, optIn].forEach(function (link) {
      link.addEventListener('click', function (e) {
        e.preventDefault();
        var out = link === optOut;
        if (window.usage) { if (out) window.usage.optOut(); else window.usage.optIn(); }
        else { try { if (out) localStorage.setItem('usage-analytics-opt-out', '1'); else localStorage.removeItem('usage-analytics-opt-out'); } catch (err) {} }
        tell(out);
      });
    });
  }

  /* Dates in the page's language ("9 December 2026"). */
  document.querySelectorAll('[data-local-date]').forEach(function (el) {
    try {
      var d = new Date(el.getAttribute('datetime') + 'T12:00:00Z');
      el.textContent = d.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
    } catch (e) { /* keep the ISO date */ }
  });

  /* Prices in the visitor's currency, where the table has their country. */
  (function () {
    var spans = document.querySelectorAll('.js-price'), data = document.getElementById('prices');
    if (!spans.length || !data || !window.Intl) return;
    var prices; try { prices = JSON.parse(data.textContent); } catch (e) { return; }
    var zones = { 'Europe/London': 'GB', 'Europe/Belfast': 'GB', 'Europe/Guernsey': 'GB', 'Europe/Jersey': 'GB', 'Europe/Isle_of_Man': 'GB' };
    var country = '';
    try {
      var zone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      if (zones[zone]) country = zones[zone];
      else if (/^America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit|Boise|Indiana|Kentucky)|^Pacific\/Honolulu/.test(zone)) country = 'US';
    } catch (e) { /* default */ }
    if (!country) {
      var langs = navigator.languages || [navigator.language || ''];
      for (var i = 0; i < langs.length && !country; i++) { var m = /-([A-Z]{2})$/i.exec(langs[i]); if (m && prices.table[m[1].toUpperCase()]) country = m[1].toUpperCase(); }
    }
    var row = prices.table[country] || prices.table[prices['default']];
    if (!row) return;
    spans.forEach(function (s) {
      var amount = row[s.getAttribute('data-plan')];
      if (amount == null) return;
      try { s.textContent = new Intl.NumberFormat(locale, { style: 'currency', currency: row.currency, currencyDisplay: 'narrowSymbol' }).format(amount); } catch (e) { /* keep */ }
    });
  })();
})();
