/* The sea life guide in the browser: loads assets/data/species.json once and searches it the way
   people describe animals ("yellow and blue fish"). Shared by the home page and /sea-life/. */
window.catalogue = (function () {
  'use strict';
  var data = null, loading = null, index = null, vocab = Object.create(null);
  var words = {}, kinds = {}, local = {}, lexicon = Object.create(null), phrases = [];
  try { var c = JSON.parse(document.getElementById('sealife-words').textContent); words = c.colours; kinds = c.kinds; local = c; } catch (e) { /* English below */ }
  var plain = function (s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’'\u200c\u200d]/g, ''); };
  /* Row fields. */
  var ID = 0, NAME = 1, SCI = 2, FAMILY = 3, GROUP = 4, HASH = 5, SHAPE = 6, COLOURS = 7, SIZE = 8, DEPTH = 9, DANGER = 10, NAMES = 11;
  /* Typed words are looked up in these, so none of them may know "constructor". */
  var ALSO = { __proto__: null, gray: 'grey', silver: 'grey', silvery: 'grey', gold: 'yellow', golden: 'yellow', violet: 'purple', lilac: 'purple', magenta: 'pink', navy: 'blue', turquoise: 'blue', teal: 'blue', tan: 'brown', beige: 'brown', crimson: 'red', scarlet: 'red', dark: 'black' };
  /* Words for a kind of animal, and the groups it may be in. */
  var KIND = { __proto__: null, fish: ['fish'], shark: ['shark_ray'], ray: ['shark_ray'], slug: ['nudibranch'], nudi: ['nudibranch'], nudibranch: ['nudibranch'], crab: ['crustacean'], shrimp: ['crustacean'], prawn: ['crustacean'], lobster: ['crustacean'], octopus: ['octopus_squid'], squid: ['octopus_squid'], cuttlefish: ['octopus_squid'], jellyfish: ['cnidarian'], jelly: ['cnidarian'], coral: ['cnidarian'], anemone: ['cnidarian', 'fish'], starfish: ['echinoderm'], star: ['echinoderm', 'fish'], urchin: ['echinoderm'], snail: ['snail'], shell: ['snail', 'bivalve'], clam: ['bivalve'], worm: ['worm'], sponge: ['sponge', 'fish'], turtle: ['reptile'], snake: ['reptile', 'fish'], whale: ['mammal', 'shark_ray'], dolphin: ['mammal', 'fish'], seal: ['mammal'] };
  /* Parts and looks: they push likely animals up the list and never rule one out. */
  var PART = { __proto__: null, leg: ['crustacean', 'echinoderm'], claw: ['crustacean'], pincer: ['crustacean'], antenna: ['crustacean'], tentacle: ['octopus_squid', 'cnidarian'], arm: ['octopus_squid', 'echinoderm'], sucker: ['octopus_squid'], spine: ['echinoderm'], wing: ['shark_ray'], fin: ['fish'], scale: ['fish'], squishy: ['nudibranch', 'cnidarian'], slimy: ['nudibranch'], frilly: ['nudibranch', 'flatworm'], see: ['cnidarian', 'comb_jelly'], transparent: ['cnidarian', 'comb_jelly', 'crustacean'], clear: ['cnidarian', 'comb_jelly'] };
  var MARK = { __proto__: null, stripe: /strip|band|barred|\bbar\b|tiger|zebra|lined|sergeant|convict|clownfish|anemonefish/, stripy: /strip|band|lined|zebra|clownfish|anemonefish/, striped: /strip|band|barred|zebra|lined|sergeant|convict|clownfish|anemonefish/, line: /lined?\b|strip/, band: /band|strip/, spot: /spot|dot|leopard|pox|freckl/, spotted: /spot|dot|leopard|freckl/, spotty: /spot|dot|leopard|freckl/, dot: /spot|dot/, dotted: /spot|dot/, spiky: /urchin|spin|porcupine/, spiny: /urchin|spin|porcupine/, spike: /urchin|spin|porcupine/, flat: /flounder|\bsole\b|flathead|flat|halibut|turbot|\bray\b/ };
  /* Longest length in cm: [at least, at most]. */
  var SIZED = { __proto__: null, tiny: [0, 6], minute: [0, 6], little: [0, 16], small: [0, 16], big: [60, 1e6], large: [60, 1e6], huge: [180, 1e6], massive: [180, 1e6], giant: [150, 1e6], enormous: [180, 1e6] };
  var FORMED = { __proto__: null, long: [3.2, 99], thin: [3.2, 99], slender: [3.2, 99], skinny: [3.2, 99], round: [0, 1.45], fat: [0, 1.6], tall: [0, 1.2] };
  var SKIP = /^(a|an|and|the|with|of|on|in|it|i|we|saw|seen|like|looks?|looking|some|that|this|was|were|had|has|have|its|is|very|really|lots?|many|thing|things|animal|creature|critter|body|all|over|about|cm|at|by|to|my|one|bit|kind|sort|swimming|hiding|sitting|sand|reef|bright|colou?red|colou?rful|pattern(ed)?|something|or|maybe|but|head|tail|face|eyes?|mouth|nose|back|belly|ball|shaped?)$/;
  var one = function (t) { return t.length > 3 ? t.replace(/(sh|ch|x)es$/, '$1').replace(/([^s])s$/, '$1') : t; };

  /* Other languages: this page's words for colours, kinds and looks, turned into the English ones above,
     and its names for the animals. English names and words go on working. Chinese, Japanese and Thai
     are written without spaces, so their words are cut out of the sentence first, longest first. */
  var UNSPACED = /[\u0e00-\u0e7f\u3040-\u30ff\u3400-\u9fff]/;
  Object.keys(local.search || {}).forEach(function (english) {
    local.search[english].split(/[,،、，]/).forEach(function (w) { w = plain(w).trim(); if (!w) return; if (/\s/.test(w) || UNSPACED.test(w)) phrases.push([w, english]); else if (!lexicon[w]) lexicon[w] = english; });
  });
  phrases.sort(function (a, b) { return b[0].length - a[0].length; });
  /* The words typed, each as { w: the word to weigh, raw: as typed }. */
  function read(text) {
    var out = [], held = []; text = ' ' + plain(text).replace(/\u0001/g, ' ') + ' ';
    phrases.forEach(function (p) { var spaced = !UNSPACED.test(p[0]), at = spaced ? ' ' + p[0] + ' ' : p[0]; while (text.indexOf(at) >= 0) { text = text.replace(at, ' \u0001' + held.length + ' '); held.push(p); } });
    text.replace(/[^\p{L}\p{M}\p{N}\u0001 ]/gu, ' ').split(/\s+/).filter(Boolean).forEach(function (t) {
      if (t[0] === '\u0001') { var p = held[+t.slice(1)]; out.push({ w: p[1], raw: p[0] }); } else out.push({ w: lexicon[t] || t, raw: t });
    });
    return out;
  }

  function load() {
    var get = function (url) { return fetch(url).then(function (r) { if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); }); };
    return loading || (loading = Promise.all([get('/assets/data/species.json'), local.names ? get(local.names).catch(function () { return {}; }) : {}]).then(function (both) {
      var d = both[0], names = both[1], id; for (id in local.animals || {}) names[id] = local.animals[id];
      d.rows.forEach(function (r) { var n = names[r[ID]]; if (n && n !== r[NAME]) { r[NAMES] = [r[NAME]].concat(r[NAMES] || []); r[NAME] = n; } });
      data = d;
      index = d.rows.map(function (r) {
        var name = plain(r[NAME]);
        return { row: r, name: name, all: ' ' + [name, plain(r[SCI]), plain(r[FAMILY] || ''), plain((r[NAMES] || []).join(' ')).replace(/-/g, ' ')].join(' ').replace(/-/g, ' '), colours: String(r[COLOURS] || '').split('').map(function (c) { return parseInt(c, 16); }), group: d.groups[r[GROUP]] };
      });
      index.forEach(function (e) { e.all.split(' ').forEach(function (w) { if (w.length > 3) vocab[w] = 1; }); });
      return d;
    }, function (e) { loading = null; throw e; })); // Asked again next time, when the signal may be back
  }
  function colourOf(word) {
    for (var i = 0; i < data.colours.length; i++) { var c = data.colours[i]; if (word === c || word === plain(words[c] || c) || ALSO[word] === c) return i; }
    return -1;
  }
  /* One slip of the finger, or two in a long word: the nearest word the guide knows. */
  function near(word) {
    var best = null, most = word.length > 7 ? 2 : 1, a, b, row, prev, i, j, least;
    if (word.length < 5 || vocab[word]) return word;
    for (b in vocab) {
      if (Math.abs(b.length - word.length) > most) continue;
      a = word; prev = []; for (j = 0; j <= b.length; j++) prev[j] = j;
      for (i = 1; i <= a.length; i++) { row = [i]; least = i; for (j = 1; j <= b.length; j++) { row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (row[j] < least) least = row[j]; } prev = row; if (least > most) break; }
      if (least <= most && prev[b.length] <= most && (!best || prev[b.length] < best[0])) best = [prev[b.length], b];
    }
    return best ? best[1] : word;
  }
  var within = function (v, range) { return v >= range[0] && v <= range[1]; };
  /* f: { text, group, colours: [index] } → rows, best first (the file's order is most seen first).
     Buttons rule animals out. Typed words are weighed, and only the animals that miss the fewest stay. */
  function search(f) {
    var tokens = read(f.text || ''), kept = tokens.filter(function (t) { return t.w !== 'skip' && !SKIP.test(t.w); });
    if (!kept.length) kept = tokens;
    var must = f.colours || [], need = [], rest = [], soft = [];
    kept.forEach(function (x) {
      var t = x.w, c = colourOf(t.replace(/ish$/, '')), w = one(t);
      if (c >= 0) { if (need.indexOf(c) < 0) need.push(c); }
      else if (MARK[t] || MARK[w]) soft.push({ mark: MARK[t] || MARK[w] }); else if (SIZED[t]) soft.push({ size: SIZED[t], word: t }); else if (FORMED[t]) soft.push({ form: FORMED[t], word: t }); else if (PART[w]) soft.push({ part: PART[w], word: w });
      else rest.push(x);
    });
    rest = rest.map(function (x) {
      var w = one(x.w), raw = plain(x.raw), hit = KIND[w] || index.some(function (e) { return e.all.indexOf(w) >= 0; });
      return { w: hit ? w : one(near(x.w)), raw: raw === x.w ? '' : raw, short: UNSPACED.test(raw) };
    });
    var fit = function (e, w, short) {
      if ((' ' + e.name + ' ').indexOf(' ' + w) >= 0) return 14; if (e.name.indexOf(w) >= 0) return 10;
      if (e.all.indexOf(' ' + w) >= 0) return 7; return (w.length > 3 || short) && e.all.indexOf(w) >= 0 ? 3 : 0;
    };
    var whole = plain(f.text || '').trim(), out = [], fewest = 1e9, asked = rest.length + need.length;
    index.forEach(function (e, at) {
      if (f.group && e.group !== f.group) return;
      var i, score = 0, missed = 0, r = e.row;
      for (i = 0; i < must.length; i++) { if (e.colours.indexOf(must[i]) < 0) return; score -= e.colours.indexOf(must[i]) * 1.5; }
      if (whole && e.name === whole) score += 60; else if (whole.length > 2 && e.name.indexOf(whole) >= 0) score += 26; else if (whole.length > 2 && e.all.indexOf(whole) >= 0) score += 18;
      for (i = 0; i < need.length; i++) {
        var seen = e.colours.indexOf(need[i]), named = (' ' + e.name).indexOf(' ' + data.colours[need[i]]) >= 0;
        // The colour that covers most of the animal is the one people say first.
        if (seen >= 0) score += Math.max(3, 10 - seen * 3 - (seen > i ? 1 : 0)); else if (named) score += 4; else missed++;
      }
      for (i = 0; i < rest.length; i++) {
        var w = rest[i].w, kind = KIND[w], got = Math.max(fit(e, w, rest[i].short), rest[i].raw ? fit(e, rest[i].raw, rest[i].short) : 0);
        if (kind) got = kind.indexOf(e.group) < 0 ? got - 5 : kind[0] === e.group ? 9 + (w === 'fish' ? 0 : Math.min(got, 7)) : got && got + 4;
        if (got > 0) score += got; else missed++;
      }
      for (i = 0; i < soft.length; i++) {
        var s = soft[i];
        if (s.word && (' ' + e.name).indexOf(' ' + s.word) >= 0) score += 8;
        else if (s.mark) score += s.mark.test(e.all) ? 7 : 0;
        else if (s.part) score += s.part.indexOf(e.group) >= 0 ? 9 : 0;
        else if (s.size) score += !r[SIZE] ? -3 : within(r[SIZE], s.size) ? 9 : -12;
        else if (s.form) score += within(r[SHAPE], s.form) ? 7 : -5;
      }
      if (need.length) score -= Math.max(0, e.colours.length - need.length) * 1.2;
      if (missed < fewest) fewest = missed;
      out.push([score - at / index.length * 6, r, missed]);
    });
    // Nothing they typed fits anything: say so, rather than list everything.
    if (asked && fewest >= asked) return [];
    // A description that fits only a few also lists the nearly right ones, after them.
    var spare = need.length + soft.length && out.filter(function (o) { return o[2] === fewest; }).length < 8 && fewest + 1 < asked ? fewest + 1 : -1;
    if (asked) out = out.filter(function (o) { return o[2] === fewest || o[2] === spare; });
    if (tokens.length || must.length) out.sort(function (a, b) { return a[2] - b[2] || b[0] - a[0]; });
    if (!asked && soft.length) out = out.slice(0, 400);
    return out.map(function (o) { return o[1]; });
  }
  return {
    load: load, search: search, data: function () { return data; }, kinds: kinds,
    picture: function (r) { return '/assets/sealife/' + r[ID] + '-' + r[HASH] + '.webp'; },
    detail: function (id) { return fetch('/assets/data/s/' + (id % 64) + '.json').then(function (r) { if (!r.ok) throw new Error('details ' + r.status); return r.json(); }).then(function (d) { return d[id] || {}; }); }
  };
})();
