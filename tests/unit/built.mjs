// The site as Jekyll built it, read once for every test: each page parsed, with its language and its address.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { load as yaml } from "js-yaml";
import { parse } from "node-html-parser";

export const ROOT = fileURLToPath(new URL("../../", import.meta.url));
export const BUILT = join(ROOT, "_site");
export const ORIGIN = "https://divelore.app";
if (!existsSync(join(BUILT, "index.html"))) throw new Error("No built site in _site: run scripts/test.sh");

export const data = (name) => yaml(readFileSync(join(ROOT, "_data", name), "utf8"));
export const config = yaml(readFileSync(join(ROOT, "_config.yml"), "utf8"));
export const languages = data("languages.yml").map((l) => ({ ...l, code: String(l.code), slug: l.slug ? String(l.slug) : "" })).filter((l) => l.enabled);
export const words = (code) => data(`i18n/${code}.yml`);

function walk(dir) {
  return readdirSync(dir).flatMap((name) => { const path = join(dir, name); return statSync(path).isDirectory() ? walk(path) : [path]; });
}
export const files = new Set(walk(BUILT).map((path) => "/" + relative(BUILT, path)));

export const pages = [...files].filter((f) => f.endsWith(".html")).map((file) => {
  const html = readFileSync(join(BUILT, file), "utf8");
  const url = file.replace(/index\.html$/, "");
  const doc = parse(html, { comment: false, blockTextElements: { script: true, style: true, pre: true } });
  const all = doc.querySelectorAll("*");
  const lang = languages.find((l) => l.slug && url.startsWith(`/${l.slug}/`)) ?? languages.find((l) => !l.slug);
  return { file, url, html, doc, all, lang, suffix: url.replace(lang.slug ? `/${lang.slug}/` : "/", ""), ids: new Set(all.map((e) => e.id).filter(Boolean)), indexed: file !== "/404.html" };
});
export const byUrl = new Map(pages.map((p) => [p.url, p]));
export const meta = (page, name) => page.doc.querySelector(`meta[name="${name}"], meta[property="${name}"]`)?.getAttribute("content");
export const decode = (s) => parse(`<p>${s}</p>`).textContent;
/* Runs a check on every page and reports every fault at once, not only the first. */
export function faults(check, over = pages) {
  return over.flatMap((page) => [...(check(page) ?? [])].map((fault) => `${page.url}: ${fault}`));
}
