/* Divelore website. No cookies, no storage except the language you pick (localStorage "lang"),
   no trackers. Everything here is progressive: the page reads fine without it. */
(function () {
  'use strict';
  var doc = document.documentElement;
  doc.classList.add('js');
  var locale = doc.getAttribute('data-locale') || doc.lang;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 1. Language menu: go to this page in the chosen language, and remember the choice. */
  document.querySelectorAll('[data-lang-menu]').forEach(function (menu) {
    menu.addEventListener('change', function () {
      var opt = menu.options[menu.selectedIndex];
      try { localStorage.setItem('lang', opt.getAttribute('data-code')); } catch (e) { /* private mode */ }
      location.href = menu.value + location.hash;
    });
  });

  /* 2. Things drift in as you reach them (and start their animations then). */
  var reveal = document.querySelectorAll('[data-reveal], .dive, [data-journey]');
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: .15 });
    reveal.forEach(function (el) { io.observe(el); });
  } else {
    reveal.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* 3. The depth gauge: 0 m at the top of the page, 40 m at the seabed. */
  var gauge = document.querySelector('[data-gauge]');
  if (gauge) {
    var thumb = gauge.querySelector('[data-gauge-thumb]'), value = gauge.querySelector('[data-gauge-value]');
    var last = -1, ticking = false;
    var update = function () {
      ticking = false;
      var max = Math.max(1, doc.scrollHeight - innerHeight);
      var p = Math.min(1, Math.max(0, scrollY / max));
      var metres = Math.round(p * 40);
      gauge.style.setProperty('--p', p.toFixed(4));
      thumb.style.setProperty('--p', p.toFixed(4));
      if (metres !== last) { value.textContent = metres; last = metres; }
    };
    addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    addEventListener('resize', update);
    update();
  }

  /* 4. Nav: highlight the section you're in. */
  var links = document.querySelectorAll('.nav__links a[href^="#"]');
  if (links.length && 'IntersectionObserver' in window) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        links.forEach(function (a) { a.classList.toggle('is-active', a.getAttribute('href') === '#' + e.target.id); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    links.forEach(function (a) { var s = document.querySelector(a.getAttribute('href')); if (s) spy.observe(s); });
  }

  /* 5. "Describe it": tap a description, watch it typed, see the matches pop in. */
  var demo = document.querySelector('[data-describe]'), chips = document.querySelector('[data-describe-chips]');
  if (demo && chips) {
    var text = demo.querySelector('[data-describe-text]'), ph = demo.querySelector('[data-describe-ph]');
    var thinking = demo.querySelector('[data-describe-thinking]'), results = demo.querySelector('[data-describe-results]');
    var label = function (k) { var t = demo.querySelector('template[data-label="' + k + '"]'); return t ? t.innerHTML.trim() : ''; };
    var run = 0, auto = true;
    var play = function (chip) {
      var id = ++run, q = chip.textContent.trim(), ids = chip.getAttribute('data-ids').split(',');
      chips.querySelectorAll('.chip').forEach(function (c) { c.setAttribute('aria-pressed', c === chip ? 'true' : 'false'); });
      results.innerHTML = ''; thinking.classList.remove('is-on'); ph.hidden = true; text.textContent = '';
      var i = 0;
      var show = function () {
        if (id !== run) return;
        thinking.classList.remove('is-on');
        ids.forEach(function (key, n) {
          var tpl = demo.querySelector('template[data-species="' + key + '"]');
          if (!tpl) return;
          var row = tpl.content.firstElementChild.cloneNode(true);
          row.style.setProperty('--i', n);
          row.querySelector('.sf-badge').textContent = label(n === 0 ? 'best' : 'also');
          results.appendChild(row);
        });
      };
      if (reduce) { text.textContent = q; show(); return; }
      var type = function () {
        if (id !== run) return;
        text.textContent = q.slice(0, ++i);
        if (i < q.length) setTimeout(type, 28 + Math.random() * 40);
        else { thinking.classList.add('is-on'); setTimeout(show, 900); }
      };
      type();
    };
    chips.addEventListener('click', function (e) {
      var chip = e.target.closest('.chip');
      if (!chip) return;
      auto = false;
      play(chip);
      var r = demo.getBoundingClientRect();
      if (r.top < 0 || r.top > innerHeight * .5) demo.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    });
    // The first description plays by itself the first time the phone comes into view.
    if ('IntersectionObserver' in window) {
      var seen = new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) {
          seen.disconnect();
          if (auto) play(chips.querySelector('.chip'));
        }
      }, { threshold: .4 });
      seen.observe(demo);
    }
  }

  /* 6. Replay the journey on the map. */
  var journey = document.querySelector('[data-journey]');
  var replay = document.querySelector('[data-journey-play]');
  if (journey && replay) {
    replay.addEventListener('click', function () {
      journey.classList.remove('is-in');
      journey.classList.add('is-replay');
      void journey.offsetWidth; // restart the animations
      journey.classList.remove('is-replay');
      journey.classList.add('is-in');
    });
  }

  /* 7. Support form: posts to the Divelore API, which emails the support inbox. */
  var form = document.querySelector('[data-support]');
  if (form) {
    var status = form.querySelector('[data-status]'), send = form.querySelector('[data-send]');
    var msg = function (k) { var t = form.querySelector('template[data-msg="' + k + '"]'); return t ? t.innerHTML : k; };
    var say = function (k, kind) { status.innerHTML = msg(k); status.className = 'form__status' + (kind ? ' is-' + kind : ''); };
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var data = new FormData(form);
      var message = String(data.get('message') || '').trim(), email = String(data.get('email') || '').trim();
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

  /* 7b. Privacy page: stop or restart counting this browser's visits (the usage script keeps the
     choice; it stores a flag only when someone opts out). */
  var opt = document.querySelector('[data-opt]');
  if (opt) {
    var optOut = opt.querySelector('[data-analytics-opt-out]'), optIn = opt.querySelector('[data-analytics-opt-in]');
    var shown = function (out) {
      opt.querySelector('[data-opt-status]').textContent = opt.getAttribute(out ? 'data-not-counted' : 'data-counted');
      optOut.hidden = out; optIn.hidden = !out;
    };
    var isOut = function () { try { return localStorage.getItem('usage-analytics-opt-out') === '1'; } catch (e) { return false; } };
    shown(isOut());
    [optOut, optIn].forEach(function (link) {
      link.addEventListener('click', function (e) {
        e.preventDefault();
        var out = link === optOut;
        if (window.usage) { if (out) window.usage.optOut(); else window.usage.optIn(); }
        else { try { if (out) localStorage.setItem('usage-analytics-opt-out', '1'); else localStorage.removeItem('usage-analytics-opt-out'); } catch (err) {} }
        shown(out);
      });
    });
  }

  /* 8. Dates in the page's language ("9 December 2026"). */
  document.querySelectorAll('[data-local-date]').forEach(function (el) {
    try {
      var d = new Date(el.getAttribute('datetime') + 'T12:00:00Z');
      el.textContent = d.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
    } catch (e) { /* keep the ISO date */ }
  });

  /* 9. Plus prices in the visitor's currency, where the table has their country. */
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
      try { s.textContent = new Intl.NumberFormat(locale, { style: 'currency', currency: row.currency }).format(amount); } catch (e) { /* keep */ }
    });
  })();
})();
