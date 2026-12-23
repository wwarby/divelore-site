/* /hand-signals/: the theatre, the filter and the practice quiz. */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); }, $$ = function (s) { return [].slice.call(document.querySelectorAll(s)); };
  var box = $('[data-signals]'), D = box.dataset, video = $('[data-video]'), theatre = $('[data-theatre]'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var all = $$('[data-sig]').map(function (li) { return { id: li.dataset.sig, group: li.dataset.group, el: li, t: li.querySelector('b').textContent, d: li.querySelector('span').textContent }; });
  var flip = $('[data-flip]'), speed = $('[data-speed]'), answers = $('[data-answers]'), go = $('[data-quiz-go]'), stop = $('[data-quiz-stop]'), title = $('[data-title]'), how = $('[data-how]'), n = $('[data-n]'), quiz = null;
  if (calm) video.controls = true;
  function play(id) { video.poster = '/assets/signals/' + id + '.webp'; video.src = '/assets/signals/' + id + '.mp4'; video.playbackRate = video.defaultPlaybackRate = speed.getAttribute('aria-pressed') === 'true' ? 0.5 : 1; if (!calm) video.play().catch(function () {}); }
  function show(s, quiet) { all.forEach(function (o) { o.el.classList.toggle('is-on', o === s); }); title.textContent = s.t; how.textContent = s.d; if (!quiet) play(s.id); }
  function reveal() { var r = theatre.getBoundingClientRect(); if (r.top < 70 || r.bottom > innerHeight) scrollTo({ top: r.top + scrollY - Math.max(84, (innerHeight - r.height) / 2), behavior: calm ? 'auto' : 'smooth' }); }
  all.forEach(function (s) { s.el.firstElementChild.addEventListener('click', function () { end(); show(s); reveal(); history.replaceState(null, '', '#' + s.id); if (window.usage) window.usage.track('demo_used', { demo: 'signal' }); }); });
  flip.onclick = function () { var on = flip.getAttribute('aria-pressed') !== 'true'; flip.setAttribute('aria-pressed', on); flip.lastElementChild.textContent = on ? D.mirrorOff : D.mirror; video.style.transform = on ? 'scaleX(-1)' : ''; };
  speed.onclick = function () { var on = speed.getAttribute('aria-pressed') !== 'true'; speed.setAttribute('aria-pressed', on); speed.lastElementChild.textContent = on ? D.normal : D.slow; video.playbackRate = video.defaultPlaybackRate = on ? 0.5 : 1; };
  $$('[data-g]').forEach(function (b) { b.onclick = function () { $$('[data-g]').forEach(function (o) { o.setAttribute('aria-pressed', o === b); }); all.forEach(function (s) { s.el.hidden = b.dataset.g !== 'all' && s.group !== b.dataset.g; }); if (window.sea) window.sea.measure(); }; });

  var shuffle = function (a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  function begin() { quiz = { list: shuffle(all).slice(0, 10), at: -1, score: 0 }; theatre.classList.add('is-quiz'); stop.hidden = false; answers.hidden = false; ask(); reveal(); if (window.usage) window.usage.track('demo_used', { demo: 'practise' }); }
  function end() { if (!quiz) return; quiz = null; theatre.classList.remove('is-quiz'); answers.hidden = go.hidden = stop.hidden = true; n.textContent = ''; }
  function ask() {
    quiz.at++; go.hidden = true; how.textContent = '';
    if (quiz.at >= quiz.list.length) { var s = quiz.score, x = quiz.list.length; n.textContent = ''; title.textContent = D.score.replace('{n}', s).replace('{x}', x); how.textContent = s === x ? D.all : s > 6 ? D.most : D.few; answers.textContent = ''; go.textContent = D.again; go.hidden = false; go.onclick = begin; return; }
    var right = quiz.list[quiz.at], like = shuffle(all.filter(function (s) { return s !== right && (s.group === 'life') === (right.group === 'life'); })).slice(0, 3), first = true;
    play(right.id); n.textContent = D.question.replace('{n}', quiz.at + 1).replace('{x}', quiz.list.length); title.textContent = ''; answers.textContent = '';
    shuffle(like.concat(right)).forEach(function (s) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = s.t;
      b.onclick = function () { var ok = s === right; b.classList.add(ok ? 'is-right' : 'is-wrong'); if (!ok) { first = false; how.textContent = D.wrong.replace('{x}', s.t); return; } if (first) quiz.score++; [].forEach.call(answers.children, function (o) { o.disabled = true; }); how.textContent = right.d; go.textContent = D.next; go.hidden = false; go.onclick = ask; go.focus({ preventScroll: true }); };
      answers.append(b);
    });
  }
  stop.onclick = function () { end(); show(all[0]); }; $('[data-practise]').onclick = begin;
  var start = all.filter(function (s) { return '#' + s.id === location.hash; })[0]; show(start || all[0], true);
  if ('IntersectionObserver' in window) new IntersectionObserver(function (l) { var on = l[l.length - 1].isIntersecting; if (on && !video.src) play((start || all[0]).id); else if (on && !calm) video.play().catch(function () {}); else video.pause(); }).observe(theatre);
})();
