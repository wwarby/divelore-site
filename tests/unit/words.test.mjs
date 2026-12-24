// The translations: complete, and each in step with the English.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test } from "node:test";
import { languages, ROOT, words } from "./built.mjs";

test("every language has every string, with its placeholders and lengths", () => {
  try { execFileSync("python3", ["scripts/check-i18n.py"], { cwd: ROOT, encoding: "utf8" }); }
  catch (e) { assert.fail(e.stdout?.split("\n").filter((l) => !/ ok$/.test(l)).slice(0, 30).join("\n") || e.message); }
});

test("nothing was left in English", () => {
  // A few whole sentences: names and short words can rightly be the same.
  const long = (o, path = "") => typeof o === "string" ? (o.length > 60 ? [[path, o]] : []) : o && typeof o === "object" ? Object.entries(o).flatMap(([k, v]) => long(v, `${path}.${k}`)) : [];
  const english = new Map(long(words("en")));
  const left = languages.filter((l) => l.code !== "en").flatMap((l) => long(words(l.code)).filter(([k, v]) => english.get(k) === v && !/licen[cs]es?\.|credits\.|\.name$/.test(k)).map(([k]) => `${l.code}${k}`));
  assert.deepEqual(left, []);
});
