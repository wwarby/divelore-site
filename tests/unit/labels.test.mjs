// No label the site looks up is ever missing: neither its code ("terminal_phase", "arz") nor a gap may show.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { data, faults, languages, ROOT, words } from "./built.mjs";

const read = (path) => readFileSync(join(ROOT, path), "utf8"), json = (path) => JSON.parse(read(path));
const at = (o, path) => path.split(".").reduce((v, k) => (v == null ? undefined : v[k]), o);
const none = (list) => assert.deepEqual([...new Set(list)].slice(0, 40), []);
const said = (v) => typeof v === "string" && v.trim() !== "";

test("everything the animals' data says has a word in every language", () => {
  const list = json("assets/data/species.json"), used = { group: new Set(list.groups), colour: new Set(list.colours), hab: new Set(), diets: new Set(), danger: new Set(), iucn: new Set(), look: new Set() };
  for (const file of readdirSync(join(ROOT, "assets/data/s"))) for (const animal of Object.values(json(`assets/data/s/${file}`))) {
    for (const v of animal.hab ?? []) used.hab.add(v);
    for (const v of animal.diet ?? []) used.diets.add(v);
    for (const v of animal.danger ?? []) used.danger.add(v);
    for (const [form] of animal.looks ?? []) used.look.add(form);
    if (animal.status) used.iucn.add(animal.status);
  }
  used.iucn_note = used.iucn;
  for (const [map, codes] of Object.entries(used)) assert.ok(codes.size, `no ${map} read: has the data changed shape?`);
  none(languages.flatMap(({ code }) => { const w = words(code).sealife; return Object.entries(used).flatMap(([map, codes]) => [...codes].filter((c) => !said(w[map][c])).map((c) => `${code}: sealife.${map}.${c}`)); }));
});

test("everything the site's own lists name has words in every language", () => {
  const chapters = data("features.yml"), first = Object.keys(json("_data/first.json")), licences = data("licences.yml"), signals = data("signals.yml");
  const paths = [
    ...chapters.flatMap((c) => [`chapters.${c.id}.name`, ...c.items.flatMap((f) => [`features.${f.id}.t`, `features.${f.id}.d`])]),
    ...signals.flatMap((s) => [`signals.${s.id}.t`, `signals.${s.id}.d`, `signalpage.groups.${s.group}`]),
    ...first.map((id) => `animals.${id}`),
    ...[...licences.software, ...licences.data].map((x) => `licence.items.${x.id}`),
  ];
  none(languages.flatMap(({ code }) => { const w = words(code); return paths.filter((p) => !said(at(w, p))).map((p) => `${code}: ${p}`); }));
});

test("every word a template asks for is there", () => {
  // Liquid says nothing about a missing word, it only leaves a gap. The other languages have the same words as English.
  const en = words("en"), asked = [], walk = (dir) => readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? walk(`${dir}/${f.name}`) : [`${dir}/${f.name}`]));
  for (const file of [...walk("_layouts"), ...walk("_includes")]) {
    const code = (read(file).match(/\{%[\s\S]*?%\}|\{\{[\s\S]*?\}\}/g) ?? []).join("\n"), names = new Map([["t", ""]]);
    for (const [, name, path] of code.matchAll(/assign (\w+) = t\.([\w.]+)(?=\s*-?%)/g)) names.set(name, names.has(name) && names.get(name) !== path ? null : path);
    for (const [name, path] of names) if (path !== null) for (const [, rest] of code.matchAll(new RegExp(`(?<![\\w."'])${name}\\.([a-z_0-9]+(?:\\.[a-z_0-9]+)*)`, "g"))) {
      const full = [path, rest].filter(Boolean).join(".").replace(/\.(size|first|last)$/, ""); asked.push(full);
      if (at(en, full) == null) none([`${file}: ${full}`]);
    }
  }
  assert.ok(asked.length > 200, `only ${asked.length} words found in the templates`);
});

test("no page shows a code or a gap where a word belongs", () => {
  const tops = Object.keys(words("en")).join("|"), key = new RegExp(`^(${tops})(\\.[a-z_0-9]+)+$`), code = /(?<![\w/.@#-])[a-z]+(_[a-z0-9]+)+(?![\w/.@-])/;
  none(faults(({ doc }) => {
    const out = [], look = (text, where) => { const s = text.trim(); if ((key.test(s) && !/\.json$/.test(s)) || code.test(s)) out.push(`${where} shows ${s.slice(0, 60)}`); };
    for (const e of doc.querySelector("body").querySelectorAll("*")) {
      if (/^(SCRIPT|STYLE|CODE)$/.test(e.tagName) || e.closest("dialog")) continue; // The dialogs are filled in as they open
      for (const n of e.childNodes) if (n.nodeType === 3 && n.rawText.trim()) look(n.text, `<${e.tagName.toLowerCase()}>`);
      for (const [name, value] of Object.entries(e.attributes)) {
        if (/^(aria-label|alt|title|placeholder)$/.test(name)) look(value, name);
        if (/^(aria-label|title|placeholder)$/.test(name) && !value.trim()) out.push(`empty ${name} on <${e.tagName.toLowerCase()} class="${e.getAttribute("class") ?? ""}">`);
      }
      // An empty element with nothing for a script to fill in is a word that never came.
      if (/^(H[1-4]|P|B|LI|TD|TH|DT|DD|FIGCAPTION|SUMMARY|OPTION|LABEL)$/.test(e.tagName) && !e.textContent.trim() && !e.querySelector("*") && !Object.keys(e.attributes).some((a) => /^(data-|aria-hidden|hidden|class)/.test(a))) out.push(`empty <${e.tagName.toLowerCase()}>`);
    }
    return out;
  }));
});
