// Every page in every language, as built: sound HTML, no dead links, no missing files and no leftovers.
import assert from "node:assert/strict";
import { test } from "node:test";
import { byUrl, config, data, faults, files, languages, ORIGIN, pages } from "./built.mjs";

const none = (list) => assert.deepEqual(list.slice(0, 25), [], `${list.length} faults`);

test("every language has every page", () => {
  const english = pages.filter((p) => !p.lang.slug && p.indexed).map((p) => p.suffix).sort();
  assert.ok(english.length >= 17);
  for (const l of languages) assert.deepEqual(pages.filter((p) => p.lang === l && p.indexed).map((p) => p.suffix).sort(), english, l.code);
});

test("each page says its own language and direction", () => {
  none(faults(({ doc, lang }) => {
    const html = doc.querySelector("html"), out = [];
    if (html.getAttribute("lang") !== lang.hreflang) out.push(`lang is ${html.getAttribute("lang")}`);
    if (html.getAttribute("dir") !== lang.dir) out.push(`dir is ${html.getAttribute("dir")}`);
    return out;
  }));
});

test("ids are unique", () => {
  none(faults(({ all }) => {
    const seen = new Set(), twice = new Set();
    for (const e of all) if (e.id) { if (seen.has(e.id)) twice.add(e.id); seen.add(e.id); }
    return [...twice].map((id) => `two of #${id}`);
  }));
});

test("every link inside the site leads to a page, and to a place on it", () => {
  none(faults(({ doc, url }) => doc.querySelectorAll("a[href]").flatMap((a) => {
    const to = new URL(a.getAttribute("href").replaceAll("&amp;", "&"), ORIGIN + url);
    if (to.origin !== ORIGIN) return [];
    if (files.has(to.pathname)) return [];
    const page = byUrl.get(to.pathname);
    if (!page) return [`dead link ${to.pathname}`];
    const id = decodeURIComponent(to.hash.slice(1));
    // An animal's address (#219683) opens its window rather than scrolling to it.
    if (id && !page.ids.has(id) && !(page.suffix === "sea-life/" && /^\d+$/.test(id))) return [`no #${id} on ${to.pathname}`];
    return [];
  })));
});

test("the language menu leads to pages that are there", () => {
  none(faults(({ doc }) => doc.querySelectorAll("[data-lang-menu] option").map((o) => o.getAttribute("value")).filter((v) => !byUrl.has(v)).map((v) => `menu: ${v}`)));
});

test("a page links to its own language's pages", () => {
  none(faults(({ doc, url, lang }) => doc.querySelectorAll("main a[href], header a[href]").flatMap((a) => {
    const to = new URL(a.getAttribute("href").replaceAll("&amp;", "&"), ORIGIN + url);
    const page = to.origin === ORIGIN && byUrl.get(to.pathname);
    return page && page.lang !== lang ? [`leads to ${to.pathname}`] : [];
  })));
});

test("every picture, script, style, font and clip is there", () => {
  const sources = (e) => [e.getAttribute("src"), e.getAttribute("poster"), e.getAttribute("data-fix-photo"), e.tagName === "LINK" && !/canonical|alternate/.test(e.getAttribute("rel")) && e.getAttribute("href"), ...(e.getAttribute("srcset") ?? "").split(",").map((s) => s.trim().split(" ")[0])].filter(Boolean);
  none(faults(({ all, url }) => all.flatMap(sources).filter((s) => { const to = new URL(s, ORIGIN + url); return to.origin === ORIGIN && !files.has(decodeURIComponent(to.pathname)); }).map((s) => `missing ${s}`)));
});

test("every swimming animal is one the sea knows, with its picture", () => {
  const known = data("media.yml").swim;
  none(faults(({ doc }) => doc.querySelectorAll("[data-swim]").map((e) => e.getAttribute("data-swim")).filter((s) => !known[s] || !files.has(`/assets/swim/${s}.webp`))));
});

test("pictures have alternative text and a size, so nothing jumps as they load", () => {
  none(faults(({ doc }) => doc.querySelectorAll("img").flatMap((i) => {
    const out = [], src = i.getAttribute("src") ?? "the size picture";
    if (i.getAttribute("alt") === undefined) out.push(`${src} has no alt`);
    if (i.getAttribute("src") && (!i.getAttribute("height") || (!i.getAttribute("width") && !src.includes("/badges/")))) out.push(`${src} has no size`);
    return out;
  })));
});

test("no placeholder, template code or missing word shows", () => {
  none(faults(({ html, doc }) => {
    const out = [];
    if (/\{%|\{\{|%\}|\}\}(?![\s\S]*<\/script>)/.test(html.replace(/<script[\s\S]*?<\/script>/g, ""))) out.push("Liquid code");
    // The scripts fill in {n}, {x} and the like from data- attributes; none belongs in words that show.
    for (const d of doc.querySelectorAll("dialog, template")) d.remove(); // Filled in before they open
    const seen = doc.querySelector("body").textContent.replace(/<script[\s\S]*?<\/script>/g, "");
    const left = seen.match(/\{[a-z_]+\}/g); if (left) out.push(`shows ${[...new Set(left)]}`);
    for (const e of doc.querySelectorAll("h1, h2, h3, button, a, summary, option, legend, label")) if (!e.textContent.trim() && !e.getAttribute("aria-label") && !e.querySelector("[aria-label], img[alt]") && !Object.keys(e.attributes).some((a) => a.startsWith("data-"))) out.push(`empty <${e.tagName.toLowerCase()} class="${e.getAttribute("class")}">`);
    return out;
  }));
});

test("one h1 a page, and no heading level skipped", () => {
  none(faults(({ doc }) => {
    const levels = doc.querySelectorAll("h1, h2, h3, h4").map((h) => +h.tagName[1]), out = [];
    if (levels.filter((l) => l === 1).length !== 1) out.push(`${levels.filter((l) => l === 1).length} h1s`);
    levels.forEach((l, i) => { if (i && l > levels[i - 1] + 1) out.push(`h${l} after h${levels[i - 1]}`); });
    return out;
  }));
});

test("controls have names", () => {
  none(faults(({ doc }) => doc.querySelectorAll("input, select, textarea").flatMap((e) => {
    if (e.getAttribute("type") === "hidden" || e.getAttribute("aria-label")) return [];
    if (e.id && doc.querySelector(`label[for="${e.id}"]`)) return [];
    for (let up = e.parentNode; up; up = up.parentNode) if (up.tagName === "LABEL") return [];
    return [`${e.outerHTML.slice(0, 80)} has no label`];
  })));
});

test("nobody is called but our own servers", () => {
  const ours = /^https:\/\/(divelore\.app|i\.wwarby\.com)\//;
  none(faults(({ all, url }) => all.flatMap((e) => [e.getAttribute("src"), e.tagName === "LINK" && e.getAttribute("href")].filter(Boolean)).filter((s) => !ours.test(new URL(s, ORIGIN + url).href)).map((s) => `loads ${s}`)));
});

test("App Store links name the button they came from", () => {
  const start = `${config.store.url}?pt=${config.store.provider_token}&`;
  none(faults(({ doc }) => doc.querySelectorAll('a[href*="apps.apple.com"]').map((a) => a.getAttribute("href").replaceAll("&amp;", "&")).filter((h) => !h.startsWith(start) || !/&ct=site-[a-z]+&mt=8&utm_source=divelore\.app&utm_medium=website&utm_campaign=[a-z]+$/.test(h))));
});

test("the pages stay light", () => {
  none(faults(({ html }) => html.length > 260_000 ? [`${Math.round(html.length / 1000)} kB of HTML`] : []));
});

test("every animal and hand signal has its half-size copy for phones", () => {
  for (const folder of ["assets/swim/", "assets/signals/"]) {
    const all = [...files.keys?.() ?? files].map(String).filter((f) => f.includes(folder) && f.endsWith(".webp")), full = all.filter((f) => !f.endsWith("-s.webp"));
    assert.ok(full.length > 20, folder);
    assert.deepEqual(full.filter((f) => !all.includes(f.replace(".webp", "-s.webp"))), []);
  }
});
