// Every page: opens without a fault, fits its window, and works for people who browse differently.
import AxeBuilder from "@axe-core/playwright";
import { expect, languages, overflow, PAGES, readThrough, test, words } from "./site.mjs";

for (const path of PAGES) test(`/${path} opens, reads to the end and fits${["", "sea-life/", "features/logbook/"].includes(path) ? " @sea" : ""}`, async ({ page }) => {
  await page.goto(`/${path}`);
  await expect(page.locator("h1")).toBeVisible();
  await readThrough(page);
  expect(await overflow(page)).toBe("");
  // Every picture that was asked for arrived.
  expect(await page.evaluate(() => [...document.images].filter((i) => i.complete && i.currentSrc && !i.naturalWidth).map((i) => i.src))).toEqual([]);
});

test("a page that isn't there says so, and leads home", async ({ page, seen }) => {
  seen.expects.push(/404 https:\/\/divelore\.app\/no-such-page\//);
  const answer = await page.goto("/no-such-page/");
  expect(answer.status()).toBe(404);
  await page.locator("main .btn").click();
  await expect(page).toHaveURL("https://divelore.app/");
});

test("every page in every language opens without a fault and fits a phone @exhaustive", async ({ browser, page, seen }) => {
  test.setTimeout(900_000);
  await page.setViewportSize({ width: 360, height: 740 });
  const faults = [];
  for (const l of languages) for (const path of PAGES) {
    await page.goto(`${l.base}/${path}`, { waitUntil: "load" });
    const wide = await overflow(page); if (wide) faults.push(`${l.base}/${path} is ${wide}`);
    while (seen.problems.length) faults.push(`${l.base}/${path}: ${seen.problems.pop()}`);
  }
  expect(faults).toEqual([]);
});

for (const code of ["de", "ar", "ja", "ta", "vi"]) for (const width of [320, 768, 1024, 1920]) test(`${code} fits a window ${width} wide`, async ({ page, isMobile }) => {
  test.skip(isMobile, "sizes are tried on the computer");
  await page.setViewportSize({ width, height: 900 });
  for (const path of ["", "sea-life/", "features/planning/"]) { await page.goto(`/${code}/${path}`); expect(await overflow(page), path).toBe(""); }
});

test.describe("accessibility", () => {
  // The words are over a moving picture of the sea, which axe can't see; the tests of colour are in unit/colours.test.mjs.
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  for (const path of ["", "features/", "features/dive-computers/", "sea-life/", "hand-signals/", "support/", "privacy/", "credits/", "ar/", "ja/sea-life/"]) test(`/${path} has no faults axe can find`, async ({ page }) => {
    test.slow(); // The guide is 42,000 px tall, and Safari's engine has no graphics card here
    await page.goto(`/${path}`);
    await readThrough(page);
    const { violations } = await new AxeBuilder({ page }).disableRules(["color-contrast"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target).join(" | ")}`)).toEqual([]);
  });
  test("an animal's window has no faults axe can find", async ({ page }) => {
    await page.goto("/sea-life/#137206");
    await expect(page.locator("[data-fish]")).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).include("[data-fish]").analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target).join(" | ")}`)).toEqual([]);
  });
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  for (const path of ["", "features/", "sea-life/", "hand-signals/", "support/", "ar/"]) test(`/${path} still reads`, async ({ page }) => {
    await page.goto(`/${path}`);
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator("main p").first()).toBeVisible();
    await expect(page.locator("footer nav").first()).toBeVisible();
  });
});

test("the words can be made twice as big", async ({ page }) => {
  await page.goto("/");
  await page.addStyleTag({ content: "body{font-size:36px}" });
  expect(await overflow(page)).toBe("");
});

test("the skip link goes to the page", async ({ page, isMobile, browserName }) => {
  test.skip(isMobile || browserName === "webkit", "a keyboard's job, and Safari tabs to links only when told to");
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.locator(".skip")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#main$/);
});

test("printing works: the words are on the page @live", async ({ page, isMobile }) => {
  test.skip(isMobile);
  await page.goto("/privacy/");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("h1")).toBeVisible();
  await expect(page.locator(".doc p").first()).toContainText(/\w/);
});

test("the home page is up, with its words, pictures and search @live", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1")).toContainText(words("en").hero.line1);
  await page.locator("#find-q").fill("clownfish");
  await expect(page.locator("[data-find-out] a").first()).toContainText(/clown/i);
});
