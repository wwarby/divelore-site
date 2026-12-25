// The sea life explorer: the search, the buttons, and an animal's window.
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, words } from "./site.mjs";
const t = words("en"), CLOWN = "278400", TURTLE = "137206";
const count = (page) => page.locator("[data-n]"), tiles = (page) => page.locator("[data-grid] li"), fish = (page) => page.locator("[data-fish]");

test("lists everything, more as you scroll", async ({ page }) => {
  await page.goto("/sea-life/");
  await expect(count(page)).toHaveText("2,280 animals"); await expect(tiles(page)).toHaveCount(48);
  await page.locator("[data-more]").evaluate((el) => el.scrollIntoView({ block: "end" })); await expect.poll(() => tiles(page).count()).toBeGreaterThan(90);
});

test("words, colours, kinds and order narrow it together, and Start again clears them", async ({ page }) => {
  await page.goto("/sea-life/"); await expect(count(page)).toHaveText("2,280 animals");
  const n = async () => +(await count(page).textContent()).replace(/\D/g, "");
  await page.locator("[data-group]").first().selectOption("shark_ray"); const rays = await n(); expect(rays).toBeGreaterThan(20); expect(rays).toBeLessThan(600);
  await page.locator("[data-sort]").selectOption("2"); await expect(tiles(page).first()).toContainText(/whale shark/i);
  await page.locator("[data-colours] button[title='Blue']").click(); expect(await n()).toBeLessThan(rays);
  await page.locator("[data-q]").fill("zzzzqqqq"); await expect(count(page)).toHaveText(t.sealife.none); await expect(tiles(page)).toHaveCount(0);
  await page.locator("[data-reset]").click(); await expect(count(page)).toHaveText("2,280 animals"); await expect(page.locator("[data-reset]")).toBeHidden(); await expect(page.locator("[data-q]")).toHaveValue("");
  await expect(page.locator("[data-colours] [aria-pressed=true]")).toHaveCount(0);
});

test("a search can be linked to", async ({ page }) => {
  await page.goto("/sea-life/?q=manta"); await expect(page.locator("[data-q]")).toHaveValue("manta"); await expect(tiles(page).first()).toContainText(/manta/i);
});

test("an animal opens, shows its facts, and Escape, Back and the cross close it", async ({ page }) => {
  await page.goto("/sea-life/"); await expect(count(page)).toHaveText("2,280 animals");
  await tiles(page).first().locator("a").click(); await expect(fish(page)).toBeVisible();
  await expect(page.locator("[data-name]")).not.toBeEmpty(); await expect(page.locator("[data-size]")).toHaveText(/\d (cm|m)$/); await expect(page.locator("[data-tile=depth] p")).toHaveText(/\d–\d+ m/);
  await page.keyboard.press("Escape"); await expect(fish(page)).toBeHidden(); await expect(page).not.toHaveURL(/#\d/);
  await tiles(page).nth(1).locator("a").click(); await expect(fish(page)).toBeVisible(); await page.goBack(); await expect(fish(page)).toBeHidden();
  await tiles(page).nth(2).locator("a").click(); await expect(fish(page)).toBeVisible(); await page.locator(".fish__close").click(); await expect(fish(page)).toBeHidden();
  // The page is let go by the dialog's close event, which comes just after it hides.
  await expect.poll(() => page.evaluate(() => document.documentElement.style.overflow)).toBe("");
});

test("an animal can be linked to, and the arrows go round", async ({ page }) => {
  await page.goto(`/sea-life/#${CLOWN}`); await expect(fish(page)).toBeVisible(); await expect(page.locator("[data-name]")).toContainText(/clown|anemonefish/i);
  const name = await page.locator("[data-name]").textContent();
  await page.locator("[data-next]").click(); await expect(page.locator("[data-name]")).not.toHaveText(name); await expect(page).not.toHaveURL(new RegExp(CLOWN));
  await page.locator("[data-prev]").click(); await expect(page.locator("[data-name]")).toHaveText(name);
  await page.keyboard.press("ArrowRight"); await expect(page.locator("[data-name]")).not.toHaveText(name);
});

test("an animal that isn't there leaves the list alone", async ({ page }) => {
  for (const hash of ["999999999", "main", "%E0%A4%A", "__proto__", "constructor"]) { await page.goto("about:blank"); await page.goto(`/sea-life/#${hash}`); await expect(count(page)).toHaveText("2,280 animals"); await expect(fish(page)).toBeHidden(); }
});

test("other looks, other names and the credit", async ({ page }) => {
  await page.goto(`/sea-life/#${TURTLE}`); await expect(page.locator("[data-names] li").first()).toBeVisible();
  const more = page.locator("[data-names-more]"), all = await page.locator("[data-names] li").count(); await expect(more).toHaveText(`Show all ${all}`);
  await more.click(); await expect(page.locator("[data-names] li:visible")).toHaveCount(all); await expect(more).toBeHidden();
  await expect(page.locator("[data-credit]")).not.toBeEmpty(); await expect(page.locator("[data-wiki]")).toHaveAttribute("href", /^https:\/\/en\.wikipedia\.org\/wiki\/\S+$/);
  await page.locator("[data-next]").click(); await expect(page.locator("[data-name]")).not.toBeEmpty();
});

// Labels once showed as their codes: "terminal_phase" for a wrasse's look, "arz" for a language.
const DETAILS = fileURLToPath(new URL("../../assets/data/s/", import.meta.url)), forms = new Map(); // One animal with each look
for (const f of readdirSync(DETAILS)) for (const [id, a] of Object.entries(JSON.parse(readFileSync(DETAILS + f, "utf8")))) for (const [form] of a.looks ?? []) if (!forms.has(form)) forms.set(form, id);
for (const code of ["en", "es", "ur", "ja"]) test(`an animal's looks and languages are named, never coded, in ${code}`, async ({ page }) => {
  const w = words(code).sealife.look; expect(forms.size).toBeGreaterThan(1);
  for (const [form, id] of [...forms, ["", TURTLE]]) {
    await page.goto("about:blank"); await page.goto(`${code === "en" ? "" : `/${code}`}/sea-life/#${id}`); await expect(page.locator("[data-credit]")).not.toBeEmpty();
    if (form) await expect(page.locator("[data-looks]").getByText(w[form], { exact: true })).toHaveCount(1);
    const seen = await page.locator("[data-looks] button, [data-tags] *, [data-tile] p, [data-names] li span").allTextContents();
    expect(seen.filter((s) => /[a-z]_[a-z]/.test(s) || /^[a-z]{2,3}(-[a-z]+)?$/.test(s))).toEqual([]);
  }
  expect(await page.locator("[data-names] li span").count()).toBeGreaterThan(10);
});

// These languages write their own numerals, which once left the last animal's count behind.
for (const code of ["fa", "mr", "bn"]) test(`the count of names is right for a second animal in ${code}`, async ({ page }) => {
  await page.goto(`/${code}/sea-life/#${TURTLE}`);
  for (let i = 0; i < 4; i++) {
    await expect(page.locator("[data-credit]")).not.toBeEmpty();
    const n = await page.locator("[data-names] li").count(), more = page.locator("[data-names-more]");
    if (await more.isVisible()) await expect(more).toContainText(await page.evaluate((n) => n.toLocaleString(document.documentElement.dataset.locale), n));
    const name = await page.locator("[data-name]").textContent(); await page.locator("[data-next]").click(); await expect(page.locator("[data-name]")).not.toHaveText(name);
  }
});

test("Surprise me shows one, again and again", async ({ page }) => {
  await page.goto("/sea-life/"); await expect(count(page)).toHaveText("2,280 animals");
  for (let i = 0; i < 3; i++) { await page.locator("[data-surprise]").click(); await expect(fish(page)).toBeVisible(); await page.locator(".fish__close").click(); await expect(fish(page)).toBeHidden(); }
});

for (const clipboard of ["works", "refuses", "missing"]) test(`copying a link when the clipboard ${clipboard}`, async ({ page }) => {
  await page.addInitScript((how) => {
    window.copied = [];
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { works: { writeText: (x) => (window.copied.push(x), Promise.resolve()) }, refuses: { writeText: () => Promise.reject(new Error("no")) } }[how] });
    document.execCommand = () => { window.copied.push(String(getSelection()) || document.activeElement.value); return true; };
  }, clipboard);
  await page.goto(`/sea-life/#${CLOWN}`); const link = page.locator("[data-link]"); await link.click();
  await expect(link).toHaveText(t.sealife.copied); expect(await page.evaluate(() => window.copied)).toEqual([`https://divelore.app/sea-life/#${CLOWN}`]);
  await expect(link).toHaveText(t.sealife.link);
});

for (const [code, typed, id] of [["de", "blauer fisch", null], ["ja", "カメ", null], ["ar", "سلحفاة", null], ["fr", "requin", null], ["zh-hans", "海龟", null]]) test(`search understands ${code}`, async ({ page }) => {
  await page.goto(`/${code}/sea-life/`); await expect(tiles(page)).toHaveCount(48); const before = await count(page).textContent();
  await page.locator("[data-q]").fill(typed); await expect(count(page)).not.toHaveText(before); await expect(tiles(page).first()).toBeVisible();
});

test.describe("with a poor signal", () => {
  test.describe("no species list", () => {
    test.use({ broken: /species\.json/ });
    test("the first animals stay, and it says what's wrong", async ({ page }) => { await page.goto("/sea-life/"); await expect(count(page)).toHaveText(t.find.offline); await expect(tiles(page).first()).toBeVisible(); });
  });
  test.describe("no details, map or big picture", () => {
    test.use({ broken: /data\/s\/|globe\.json|cutouts/ });
    test("an animal still opens with what's known", async ({ page }) => { await page.goto(`/sea-life/#${CLOWN}`); await expect(fish(page)).toBeVisible(); await expect(page.locator("[data-size]")).not.toBeEmpty(); await page.waitForTimeout(200); await page.locator("[data-next]").click(); });
  });
  test.describe("no map", () => {
    test.use({ broken: /globe\.json/ });
    test("the rest of the animal shows", async ({ page }) => { await page.goto(`/sea-life/#${TURTLE}`); await expect(page.locator("[data-credit]")).not.toBeEmpty(); });
  });
});
