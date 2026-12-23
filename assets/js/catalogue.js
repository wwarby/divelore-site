/* The sea life guide in the browser: loads assets/data/species.json once and searches it the way
   people describe animals ("yellow and blue fish"). Shared by the home page and /sea-life/. */
window.catalogue = (function () {
  'use strict';
  var data = null, loading = null, index = null;
  var words = {}, kinds = {};
  try { var c = JSON.parse(document.getElementById('sealife-words').textContent); words = c.colours; kinds = c.kinds; } catch (e) { /* English below */ }
  var plain = function (s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ''); };
  /* Row fields. */
  var ID = 0, NAME = 1, SCI = 2, FAMILY = 3, GROUP = 4, HASH = 5, SHAPE = 6, COLOURS = 7, SIZE = 8, DEPTH = 9, DANGER = 10, NAMES = 11;
  var ALSO = { gray: 'grey', silver: 'grey', gold: 'yellow', golden: 'yellow', violet: 'purple', lilac: 'purple', navy: 'blue', turquoise: 'blue', tan: 'brown' };
  var SHAPES = { fish: ['fish'], shark: ['shark_ray'], ray: ['shark_ray'], slug: ['nudibranch'], nudi: ['nudibranch'], nudibranch: ['nudibranch'], crab: ['crustacean'], shrimp: ['crustacean'], lobster: ['crustacean'], octopus: ['octopus_squid'], squid: ['octopus_squid'], cuttlefish: ['octopus_squid'], jellyfish: ['cnidarian'], jelly: ['cnidarian'], coral: ['cnidarian'], anemone: ['cnidarian', 'fish'], starfish: ['echinoderm'], star: ['echinoderm', 'fish'], urchin: ['echinoderm'], snail: ['snail'], shell: ['snail', 'bivalve'], clam: ['bivalve'], worm: ['worm'], sponge: ['sponge', 'fish'], turtle: ['reptile'], whale: ['mammal', 'shark_ray'], dolphin: ['mammal', 'fish'], seal: ['mammal'] };
  var SKIP = /^(a|an|and|the|with|of|on|in|it|i|saw|like|little|small|big|large|tiny|some|that|was|had|has|its|very|lots|legs|thing|animal|creature|body|striped?s?|spots?)$/;

  function load() {
    return loading || (loading = fetch('/assets/data/species.json').then(function (r) { if (!r.ok) throw new Error('species ' + r.status); return r.json(); }).then(function (d) {
      data = d;
      index = d.rows.map(function (r) {
        var name = plain(r[NAME]), bits = parseInt(r[COLOURS] || '0', 16);
        return { row: r, name: name, all: ' ' + [name, plain(r[SCI]), plain(r[FAMILY] || ''), plain((r[NAMES] || []).join(' ')).replace(/-/g, ' ')].join(' ').replace(/-/g, ' '), bits: bits, group: d.groups[r[GROUP]] };
      });
      return d;
    }));
  }
  function colourOf(word) {
    for (var i = 0; i < data.colours.length; i++) { var c = data.colours[i]; if (word === c || word === plain(words[c] || c) || ALSO[word] === c) return i; }
    return -1;
  }
  /* f: { text, group, colours: [index] } → rows, best first (the file's order is most seen first). */
  function search(f) {
    var tokens = plain(f.text || '').replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter(Boolean), kept = tokens.filter(function (t) { return !SKIP.test(t); });
    if (!kept.length) kept = tokens;
    var need = (f.colours || []).slice(), rest = [];
    kept.forEach(function (t) { var c = colourOf(t.replace(/ish$/, '')); if (c >= 0) need.push(c); else rest.push(t); });
    var whole = plain(f.text || '').trim(), out = [];
    index.forEach(function (e, at) {
      if (f.group && e.group !== f.group) return;
      var score = 0, i;
      if (whole && e.name === whole) score += 60; else if (whole.length > 2 && e.name.indexOf(whole) >= 0) score += 26; else if (whole.length > 2 && e.all.indexOf(whole) >= 0) score += 18;
      for (i = 0; i < need.length; i++) { if (e.bits >> need[i] & 1) score += 6; else if ((' ' + e.name).indexOf(' ' + data.colours[need[i]]) >= 0) score += 6; else return; }
      for (i = 0; i < rest.length; i++) {
        var t = rest[i], one = t.length > 3 ? t.replace(/s$/, '') : t, shape = SHAPES[one];
        if ((' ' + e.name).indexOf(' ' + t) >= 0) score += 14; else if (e.name.indexOf(one) >= 0) score += 10;
        else if (e.all.indexOf(' ' + one) >= 0) score += 7; else if (one.length > 3 && e.all.indexOf(one) >= 0) score += 3;
        else if (!shape) return;
        if (shape) { if (shape.indexOf(e.group) >= 0) score += 9; else if (score < 7) return; if (shape[0] !== e.group) score -= 5; }
      }
      // Of two that fit, the one with fewer other colours is the likelier.
      if (need.length) { var n = 0, b = e.bits; while (b) { n += b & 1; b >>= 1; } score -= Math.max(0, n - need.length) * 1.2; }
      out.push([score - at / index.length * 5, e.row]);
    });
    if (tokens.length || need.length) out.sort(function (a, b) { return b[0] - a[0]; });
    return out.map(function (o) { return o[1]; });
  }
  return {
    load: load, search: search, data: function () { return data; }, kinds: kinds,
    picture: function (r) { return '/assets/sealife/' + r[ID] + '-' + r[HASH] + '.webp'; },
    detail: function (id) { return fetch('/assets/data/s/' + (id % 64) + '.json').then(function (r) { return r.json(); }).then(function (d) { return d[id] || {}; }); }
  };
})();
