// The site's own thinking, away from the page: the sea life search, the language chosen on a first visit and the planner.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { before, test } from "node:test";
import vm from "node:vm";
import { byUrl, files, languages, ROOT } from "./built.mjs";

const read = (path) => readFileSync(join(ROOT, path), "utf8");
/* catalogue.js as a page in that language runs it, with its words from the built page. */
async function catalogue(code = "en") {
  const page = byUrl.get(code === "en" ? "/sea-life/" : `/${languages.find((l) => l.code === code).slug}/sea-life/`);
  const window = {}, words = page.doc.querySelector("#sealife-words").textContent;
  vm.runInNewContext(read("assets/js/catalogue.js"), { window, document: { getElementById: () => ({ textContent: words }) }, fetch: async (url) => ({ ok: true, json: async () => JSON.parse(read(url.slice(1))) }), Promise, console });
  await window.catalogue.load();
  return { find: (text, more = {}) => window.catalogue.search({ text, ...more }), ...window.catalogue };
}
let en; before(async () => { en = await catalogue(); });
const names = (rows, n = 8) => rows.slice(0, n).map((r) => r[1]).join(" | ");

test("every animal has its picture, its facts and a sound row", () => {
  const d = en.data(), seen = new Set(), faults = [], details = {};
  for (const r of d.rows) {
    if (seen.has(r[0])) faults.push(`${r[0]} twice`); seen.add(r[0]);
    if (!files.has(en.picture(r))) faults.push(`${r[1]}: no picture`);
    if (!r[1] || !r[2] || !d.groups[r[4]]) faults.push(`${r[0]}: no name or kind`);
    const n = r[0] % 64; details[n] ??= JSON.parse(read(`assets/data/s/${n}.json`)); if (!details[n][r[0]]) faults.push(`${r[1]}: no facts`);
    if (r[9]?.length && r[9][0] > r[9][1]) faults.push(`${r[1]}: depth upside down`);
  }
  assert.deepEqual(faults.slice(0, 20), []); assert.equal(d.rows.length, 2280, "the number the pages quote");
});

test("the search understands how people talk", () => {
  for (const [typed, expected] of [["hammerhead", /hammerhead/i], ["yellow and blue fish", /tang|angelfish|surgeon|fusilier|butterfly/i], ["orange fish", /orange|anthias|garibaldi|anemonefish/i], ["octopus", /octopus/i], ["turtle", /turtle/i], ["manta", /manta/i], ["sea slug", /nudibranch|slug|dancer|chromodoris|dorid/i], ["amphiprion", /clown|anemonefish/i], ["TURTLES", /turtle/i]]) assert.match(names(en.find(typed)), expected, typed);
});

test("a slip of the finger still finds it, and nonsense finds nothing", () => {
  for (const [slip, right] of [["hammerhed", /hammerhead/i], ["octopuss", /octopus/i], ["baracuda", /barracuda/i], ["seahrose", /seahorse/i]]) assert.match(names(en.find(slip)), right, slip);
  assert.equal(en.find("zzzzqqqq xxkkww").length, 0);
});

test("odd typing never breaks it", () => {
  for (const odd of ["", " ", "a", "the", "*", "\\", "(((", "[a-z", "💙🐠", "\u0001", "\u00010", "constructor", "__proto__", "x".repeat(5000), "<img src=x onerror=1>", "ß İ ﬁ", "  blue   fish  "]) assert.ok(Array.isArray([...en.find(odd)]), JSON.stringify(odd));
});

test("buttons rule animals out", () => {
  const d = en.data(), blue = d.colours.indexOf("blue");
  const some = en.find("", { group: "shark_ray", colours: [blue] }); assert.ok(some.length);
  for (const r of some) { assert.equal(d.groups[r[4]], "shark_ray"); assert.ok(String(r[7]).split("").some((c) => parseInt(c, 16) === blue)); }
});

test("in every language, its own first suggestions find something", { timeout: 120_000 }, async () => {
  const none = [];
  for (const l of languages) {
    const home = byUrl.get(l.slug ? `/${l.slug}/` : "/"), c = await catalogue(l.code);
    for (const b of home.doc.querySelectorAll("[data-find-tries] button")) if (!c.find(b.textContent.trim()).length) none.push(`${l.code}: ${b.textContent}`);
  }
  assert.deepEqual(none, []);
});

test("a search is quick enough to run as you type", () => {
  const t = performance.now(); for (const q of ["y", "ye", "yellow", "yellow fish with", "smal red shrmp with lots of legs"]) en.find(q);
  assert.ok(performance.now() - t < 700, `${Math.round(performance.now() - t)} ms for five`);
});

/* The redirect in the head of the English home page, for a browser that prefers these languages. */
function visit(prefs, { saved = null, agent = "Safari", url = "/" } = {}) {
  let to = null; const code = byUrl.get(url).doc.querySelectorAll("head script").map((s) => s.textContent).find((s) => s.includes("navigator.languages"));
  vm.runInNewContext(code, { navigator: { userAgent: agent, languages: prefs, language: prefs[0] }, localStorage: { getItem: () => saved }, location: { search: "?a=1", hash: "#b", replace: (x) => (to = x) } });
  return to;
}
test("a first visit opens in the visitor's language, whatever the browser calls it", () => {
  for (const [prefs, slug] of [[["fr"], "fr"], [["fr-CH", "en"], "fr"], [["fr-CA"], "fr-ca"], [["es-AR"], "es-419"], [["es"], "es"], [["pt"], "pt-br"], [["pt-AO"], "pt-pt"], [["zh"], "zh-hans"], [["zh-SG"], "zh-hans"], [["zh-Hant-HK"], "zh-hk"], [["zh-MO"], "zh-hk"], [["zh-Hans-HK"], "zh-hans"], [["zh-TW"], "zh-hant"], [["nn"], "no"], [["iw"], "he"], [["in"], "id"], [["cy", "de-CH"], "de"], [["DE_de"], "de"]]) assert.equal(visit(prefs), `/${slug}/?a=1#b`, prefs.join());
  for (const prefs of [["en-GB", "fr"], ["cy"], [""], ["xx-YY"], ["cy", "en", "fr"]]) assert.equal(visit(prefs), null, prefs.join());
});
test("every language can be arrived at", () => { for (const l of languages) if (l.slug) assert.equal(visit([l.hreflang]), `/${l.slug}/?a=1#b`, l.code); });
test("a choice wins, a crawler is left alone, and a page already in a language stays", () => {
  assert.equal(visit(["fr"], { saved: "en" }), null); assert.equal(visit(["fr"], { saved: "de" }), "/de/?a=1#b"); assert.equal(visit(["en"], { saved: "gone" }), null);
  for (const agent of ["Googlebot/2.1", "bingbot", "facebookexternalhit/1.1", "Chrome-Lighthouse"]) assert.equal(visit(["fr"], { agent }), null, agent);
  assert.equal(visit(["fr"], { url: "/de/" }), null);
});

/* noStop() and colourFix() as home.js has them: one function cut out by its name. */
const cut = (name) => { const s = read("assets/js/home.js"), from = s.indexOf(`  function ${name}(`), to = s.indexOf("\n  }\n", from); assert.ok(from > 0 && to > from, name); return s.slice(from, to + 4); };
test("the planner is never longer than the tables divers learn", () => {
  const noStop = vm.runInNewContext(`(${cut("noStop")})`, { Math });
  // US Navy no-stop limits for air (Rev 7), in minutes: the page has to be more careful than these.
  for (const [m, navy] of [[18, 63], [21, 48], [24, 39], [27, 33], [30, 25], [33, 20], [36, 15], [39, 12]]) { const { min } = noStop(m, 0.21); assert.ok(min > 0 && min <= navy, `${m} m: ${min} against ${navy}`); }
  for (const o2 of [0.21, 0.32, 0.36]) for (let m = 7; m <= 42; m++) assert.ok(noStop(m, o2).min <= noStop(m - 1, o2).min, `${m} m on ${o2}`);
  assert.ok(noStop(33, 0.32).ppo2 < 1.4 && noStop(34, 0.32).ppo2 > 1.4, "EAN32 stops at 33 m"); assert.ok(noStop(28, 0.36).ppo2 < 1.4 && noStop(30, 0.36).ppo2 > 1.4);
});
test("the colour fix leaves a fair photo alone and warms a green one, whatever the photo", () => {
  const fix = vm.runInNewContext(`var clamp=(v,a,b)=>Math.min(b,Math.max(a,v));(${cut("colourFix")})`, { Math, Uint32Array });
  const photo = (f) => { const p = new Uint8ClampedArray(64 * 64 * 4); for (let i = 0; i < 4096; i++) p.set([...f(i), 255], i * 4); return p; };
  const apply = (m, c) => m.map((r) => r[0] * c[0] + r[1] * c[1] + r[2] * c[2] + r[4] * 255);
  const green = fix(photo((i) => [20 + i % 40, 90 + i % 110, 80 + i % 90])), out = apply(green, [40, 145, 125]); assert.ok(out[0] > 90, `red came back to ${out[0]}`);
  for (const f of [() => [0, 0, 0], () => [255, 255, 255], () => [128, 128, 128], () => [0, 0, 255], (i) => [i % 256, i % 256, i % 256]]) for (const row of fix(photo(f))) assert.ok(row.every(Number.isFinite), String(f));
});
