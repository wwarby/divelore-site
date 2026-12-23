/* /features/: narrows the list as you type or pick a chapter. */
(function () {
  'use strict';
  var plain = function (s) { return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };
  var input = document.querySelector('[data-filter]'), chips = [].slice.call(document.querySelectorAll('[data-chapter]')), n = document.querySelector('[data-filter-n]'), chapter = '';
  var groups = [].map.call(document.querySelectorAll('[data-group]'), function (g) { return { el: g, id: g.dataset.group, items: [].map.call(g.querySelectorAll('[data-feature]'), function (f) { return { el: f, text: plain(f.textContent) }; }) }; });
  function run() {
    var words = plain(input.value).split(/\s+/).filter(Boolean), total = 0;
    groups.forEach(function (g) {
      var shown = 0; g.items.forEach(function (f) { var ok = (!chapter || chapter === g.id) && words.every(function (w) { return f.text.indexOf(w) >= 0; }); f.el.hidden = !ok; if (ok) shown++; });
      g.el.hidden = !shown; g.el.classList.toggle('is-filtered', words.length > 0); total += shown;
    });
    n.textContent = total ? n.dataset.text.replace('{n}', total) : n.dataset.none;
    if (window.sea) window.sea.measure();
  }
  input.addEventListener('input', run);
  chips.forEach(function (c) { c.addEventListener('click', function () { chapter = c.dataset.chapter; chips.forEach(function (o) { o.setAttribute('aria-pressed', o === c); }); run(); }); });
  run();
})();
