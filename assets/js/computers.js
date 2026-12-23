/* /features/dive-computers/: narrows the list of dive computers as you type a maker or a model. */
(function () {
  'use strict';
  var plain = function (s) { return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}+.]+/gu, ' '); };
  var q = document.querySelector('[data-models-q]'), n = document.querySelector('[data-models-n]');
  var makers = [].map.call(document.querySelectorAll('[data-maker]'), function (el) { return { el: el, models: [].map.call(el.querySelectorAll('li'), function (li) { return { el: li, text: plain(el.dataset.maker + ' ' + li.textContent) }; }) }; });
  q.addEventListener('input', function () {
    var words = plain(q.value).split(' ').filter(Boolean), total = 0;
    makers.forEach(function (m) {
      var shown = 0; m.models.forEach(function (x) { var ok = words.every(function (w) { return x.text.indexOf(w) >= 0; }); x.el.hidden = !ok; if (ok) shown++; });
      m.el.hidden = !shown; total += shown;
    });
    n.textContent = total ? n.dataset.text.replace('{n}', total) : n.dataset.none;
    if (window.sea) window.sea.measure();
  });
})();
