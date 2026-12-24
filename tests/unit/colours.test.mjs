// Words over the water: each section's own colours against the words on it (WCAG AA, which axe can't judge there).
import assert from "node:assert/strict";
import { test } from "node:test";
import { pages } from "./built.mjs";

const light = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test("words stand out from the water in every section", () => {
  const faults = [];
  for (const { doc, url } of pages.filter((p) => !p.lang.slug)) for (const s of doc.querySelectorAll("[data-water]")) {
    const words = s.classList.contains("light") || s.classList.contains("end") ? "#06213F" : "#FFFFFF";
    for (const [, water] of s.getAttribute("style").matchAll(/--w\d:\s*(#[0-9a-f]{6})/gi)) { const c = contrast(words, water); if (c < 4.5) faults.push(`${url} ${s.id || s.getAttribute("class")}: ${words} on ${water} is ${c.toFixed(2)}`); }
  }
  assert.deepEqual(faults, []);
});
