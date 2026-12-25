/* /credits/: everyone whose photograph an illustration was drawn from. */
(function () {
  'use strict';
  var list = document.querySelector('[data-credits]'), q = document.querySelector('[data-credits-q]'), n = document.querySelector('[data-credits-n]'), all = [], shown = [], done = 0;
  function more() {
    shown.slice(done, done + 60).forEach(function (r) {
      var li = document.createElement('li'), a = document.createElement('a'), b = document.createElement('a'), s = document.createElement('span');
      a.href = list.dataset.page + '#' + r[0]; a.textContent = r[1]; b.textContent = r[2]; if (/^https:/.test(r[4])) { b.href = r[4]; b.rel = 'noopener'; } s.textContent = r[3];
      li.append(a, ' · ', b, ' · ', s); list.append(li);
    }); done += 60;
  }
  function run() {
    var t = q.value.trim().toLowerCase(); shown = t ? all.filter(function (r) { return (r[1] + ' ' + r[2]).toLowerCase().indexOf(t) >= 0; }) : all;
    n.textContent = n.dataset.text.replace('{n}', shown.length.toLocaleString(document.documentElement.lang)); list.textContent = ''; done = 0; more();
  }
  fetch('/assets/data/credits.json').then(function (r) { return r.json(); }).then(function (d) { all = d; run(); q.addEventListener('input', run); }).catch(function () { n.textContent = n.dataset.offline; });
  addEventListener('scroll', function () { if (done && done < shown.length && list.getBoundingClientRect().bottom < innerHeight + 800) more(); }, { passive: true });
})();
