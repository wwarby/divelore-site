// What search engines and link previews read, on every page in every language.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { BUILT, byUrl, config, decode, faults, files, languages, meta, ORIGIN, pages, words } from "./built.mjs";

const none = (list) => assert.deepEqual(list.slice(0, 25), [], `${list.length} faults`);
const indexed = pages.filter((p) => p.indexed);
const title = (p) => p.doc.querySelector("title").textContent;
const structured = (p) => p.doc.querySelectorAll('script[type="application/ld+json"]').map((s) => JSON.parse(s.textContent));

test("titles and descriptions fit a search result", () => {
  // Chinese, Japanese, Korean and Thai letters are twice as wide, or need fewer of them.
  none(faults((p) => {
    const out = [], t = decode(title(p)), d = decode(meta(p, "description") ?? "");
    if (t.length < 6 || t.length > 78) out.push(`title of ${t.length}: ${t}`);
    if (d.length < 25 || d.length > 170) out.push(`description of ${d.length}: ${d}`);
    return out;
  }, indexed));
});

test("no two pages of a language share a title or a description", () => {
  for (const read of [title, (p) => meta(p, "description")]) none(languages.flatMap((l) => {
    const mine = indexed.filter((p) => p.lang === l).map((p) => read(p));
    return mine.filter((x, i) => mine.indexOf(x) !== i).map((x) => `${l.code}: ${x}`);
  }));
});

test("each page names itself, and itself in every other language", () => {
  none(faults(({ doc, url, suffix }) => {
    const out = [], own = doc.querySelector('link[rel="canonical"]')?.getAttribute("href");
    if (own !== ORIGIN + url) out.push(`canonical ${own}`);
    const said = Object.fromEntries(doc.querySelectorAll('link[rel="alternate"]').map((l) => [l.getAttribute("hreflang"), l.getAttribute("href")]));
    const right = Object.fromEntries([...languages.map((l) => [l.hreflang, `${ORIGIN}${l.slug ? `/${l.slug}` : ""}/${suffix}`]), ["x-default", `${ORIGIN}/${suffix}`]]);
    for (const k in right) { if (said[k] !== right[k]) out.push(`${k} is ${said[k]}`); if (!byUrl.has(new URL(right[k]).pathname)) out.push(`${right[k]} isn't built`); }
    if (Object.keys(said).length !== Object.keys(right).length) out.push("extra alternates");
    return out;
  }, indexed));
});

test("only the missing page is kept out of search", () => {
  none(faults((p) => (/noindex/.test(meta(p, "robots")) === p.indexed ? [meta(p, "robots")] : [])));
});

test("the sitemap lists every page once, with its languages", () => {
  const xml = readFileSync(join(BUILT, "sitemap.xml"), "utf8"), urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
  assert.deepEqual([...urls].sort(), indexed.map((p) => ORIGIN + p.url).sort());
  assert.equal(xml.match(/<xhtml:link /g).length, urls.length * (languages.length + 1));
  assert.ok(xml.length < 50e6, "Google reads at most 50 MB");
  assert.match(readFileSync(join(BUILT, "robots.txt"), "utf8"), /^Sitemap: https:\/\/divelore\.app\/sitemap\.xml$/m);
});

test("link previews are complete", () => {
  none(faults((p) => ["og:title", "og:description", "og:url", "og:image", "og:image:alt", "og:locale", "twitter:card"].filter((k) => !meta(p, k)).concat(files.has(new URL(meta(p, "og:image")).pathname) ? [] : ["og:image is missing"], meta(p, "og:url") === ORIGIN + p.url ? [] : ["og:url"]), indexed));
});

test("structured data is sound and matches what the page says", () => {
  none(faults((p) => {
    const out = [], graph = structured(p).flatMap((d) => { if (d["@context"] !== "https://schema.org") out.push("no context"); return d["@graph"]; });
    const find = (type) => graph.filter((n) => n["@type"] === type), t = words(p.lang.code);
    if (JSON.stringify(graph).match(/\{[a-z]+\}|[:,[]null|\bundefined\b/)) out.push("a hole in the structured data");
    if (p.suffix === "") {
      const [app] = find("MobileApplication"), row = config.prices.table[config.prices.default];
      if (app?.offers?.length !== 2 || +app.offers[0].price !== row.yearly || app.offers[0].priceCurrency !== row.currency) out.push("prices");
      if (find("FAQPage")[0]?.mainEntity.length !== t.faq.items.length) out.push("questions");
    } else {
      const crumbs = find("BreadcrumbList")[0]?.itemListElement ?? [];
      if (crumbs.length < 2 || crumbs.at(-1).item !== ORIGIN + p.url) out.push("breadcrumbs");
      crumbs.forEach((c, i) => { if (c.position !== i + 1 || !byUrl.has(new URL(c.item).pathname)) out.push(`breadcrumb ${c.item}`); });
    }
    if (p.suffix === "hand-signals/") for (const v of find("VideoObject")) {
      if (!files.has(new URL(v.contentUrl).pathname) || !files.has(new URL(v.thumbnailUrl).pathname)) out.push(`${v.name} isn't there`);
      // Google asks for the time zone.
      if (!/T\d\d:\d\d:\d\d(Z|[+-]\d\d:\d\d)$/.test(v.uploadDate)) out.push(`uploadDate ${v.uploadDate}`);
    }
    return out;
  }, indexed));
});

test("crawlers can walk to every language from every page", () => {
  none(faults(({ doc, suffix }) => {
    const linked = new Set(doc.querySelectorAll("footer a[href][hreflang]").map((a) => a.getAttribute("href")));
    return languages.filter((l) => !linked.has(`${l.slug ? `/${l.slug}` : ""}/${suffix}`)).map((l) => `no link to ${l.code}`);
  }, indexed));
});

test("icons are there, old browsers' included", () => {
  for (const f of ["/favicon.ico", "/favicon.svg", "/favicon.png", "/apple-touch-icon.png"]) assert.ok(files.has(f), f);
});
