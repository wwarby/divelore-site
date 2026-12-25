// The home page's things to try, each as a visitor uses it.
import { expect, slide, test, words } from "./site.mjs";
const t = words("en"), stock = new URL("../../assets/photo/green-reef.webp", import.meta.url).pathname;

test.beforeEach(async ({ page }) => { await page.goto("/"); });

test("search: finds animals as you type, and puts the first ones back when cleared", async ({ page }) => {
  const box = page.locator("#find-q"), out = page.locator("[data-find-out] li"), count = page.locator("[data-find-count]"), before = await out.count();
  await box.fill("turtle");
  await expect(count).toHaveText(/^\d+ animals match$/); await expect(out.first()).toContainText(/turtle/i);
  await box.fill("zzzzqqqq"); await expect(count).toHaveText(t.find.none); await expect(out).toHaveCount(0);
  await box.fill(""); await expect(count).toHaveText(""); await expect(out).toHaveCount(before);
  await page.locator("[data-find-tries] button").nth(1).click();
  await expect(box).toHaveValue(t.find.tries[1]); await expect(count).toHaveText(/animals match/);
});

test("search: a result opens that animal", async ({ page }) => {
  await page.locator("#find-q").fill("hammerhead");
  await expect(page.locator("[data-find-count]")).not.toBeEmpty();
  const name = await page.locator("[data-find-out] a span").first().textContent();
  await page.locator("[data-find-out] a").first().click();
  await expect(page.locator("[data-fish]")).toBeVisible(); await expect(page.locator("[data-name]")).toHaveText(name);
});

test("search: every suggestion finds something", async ({ page }) => {
  for (const b of await page.locator("[data-find-tries] button").all()) { await b.click(); await expect(page.locator("[data-find-count]")).toHaveText(/match/); }
});

test.describe("with the species list out of reach", () => {
  test.use({ broken: /species\.json/ });
  test("search says so and works again later", async ({ page, context }) => {
    await page.locator("#find-q").fill("turtle");
    await expect(page.locator("[data-find-count]")).toHaveText(t.find.offline); await expect(page.locator("[data-find-out] li").first()).toBeVisible();
    await context.route(/species\.json/, (route) => route.fulfill({ path: new URL("../../assets/data/species.json", import.meta.url).pathname }));
    await page.locator("#find-q").fill("turtles"); await expect(page.locator("[data-find-count]")).toHaveText(/match/);
  });
});

test("log: drag, count, pick and save a dive", async ({ page }) => {
  const float = page.locator("[data-log-float]");
  await float.focus();
  for (const [key, to] of [["ArrowDown", 19], ["ArrowUp", 18], ["PageDown", 23], ["Home", 0], ["ArrowUp", 0], ["End", 40], ["ArrowDown", 40]]) { await page.keyboard.press(key); await expect(float).toHaveAttribute("aria-valuenow", String(to)); }
  const water = page.locator("[data-log-water]"); await water.scrollIntoViewIfNeeded();
  const r = await water.boundingBox();
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 4); await page.mouse.down(); await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2, { steps: 4 }); await page.mouse.up();
  await expect.poll(async () => +(await float.getAttribute("aria-valuenow"))).toBeGreaterThan(17); expect(+(await float.getAttribute("aria-valuenow"))).toBeLessThan(23);
  for (let i = 0; i < 12; i++) await page.locator("[data-log-more]").click();
  await expect(page.locator("[data-log-time]")).toHaveText("95");
  for (let i = 0; i < 20; i++) await page.locator("[data-log-less]").click();
  await expect(page.locator("[data-log-time]")).toHaveText("5");
  const picks = page.locator("[data-pick]"); await picks.nth(0).click(); await picks.nth(2).click(); await picks.nth(3).click(); await picks.nth(3).click();
  await expect(picks.nth(3)).toHaveAttribute("aria-pressed", "false");
  await page.locator("[data-log-save]").click();
  const top = page.locator("[data-log-stack] .entry").first();
  await expect(top).toContainText("214"); await expect(top).toContainText("5 min"); await expect(top).toContainText(t.log.species.replace("{n}", 2)); await expect(top.locator("img")).toHaveCount(2);
  await expect(page.locator("[data-log-stack] .entry")).toHaveCount(3);
  await page.locator("[data-log-save]").click(); await expect(top).toContainText("215");
  await expect(picks.nth(0)).toHaveAttribute("aria-pressed", "false"); // The next dive starts empty
});

test("replay: the slider moves the dive and its photo", async ({ page }) => {
  await slide(page.locator("[data-scrub]"), 1000);
  await expect(page.locator("[data-now-time]")).toHaveText("52"); await expect(page.locator("[data-now-depth]")).toHaveText("0.0 m");
  await slide(page.locator("[data-scrub]"), 330);
  await expect(page.locator("[data-now-time]")).toHaveText("17"); await expect(page.locator("[data-now-depth]")).toHaveText(/^2[678]\.\d m$/);
  await expect(page.locator("[data-shot].is-on")).toHaveCount(1); await expect(page.locator("[data-shot]").nth(1)).toHaveClass(/is-on/);
});

test("replay: plays by itself until touched", async ({ page }) => {
  await page.locator("[data-replay]").scrollIntoViewIfNeeded();
  const depth = page.locator("[data-now-depth]"), at = await depth.textContent();
  await expect(depth).not.toHaveText(at);
  await slide(page.locator("[data-scrub]"), 500);
  const held = await depth.textContent(); await page.waitForTimeout(400); await expect(depth).toHaveText(held);
});

test("colour: corrects each photo, and the visitor's own", async ({ page }) => {
  await page.locator("[data-fix]").scrollIntoViewIfNeeded();
  const matrix = page.locator("[data-fix-matrix]"), plain = "1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 1 0";
  await expect(matrix).not.toHaveAttribute("values", plain); const first = await matrix.getAttribute("values");
  await page.locator("[data-fix-photo]").nth(1).click(); await expect(matrix).not.toHaveAttribute("values", first); await expect(page.locator("[data-fix-photo]").nth(1)).toHaveAttribute("aria-pressed", "true");
  await slide(page.locator("[data-fix-strength]"), 0); await expect(matrix).toHaveAttribute("values", /^1\.0000 0\.0000 0\.0000 0\.0000 0\.0000 /);
  await slide(page.locator("[data-fix-cut]"), 20); expect(await page.locator("[data-fix]").evaluate((e) => e.style.getPropertyValue("--cut"))).toBe("20%");
  await page.locator("[data-fix-own]").setInputFiles(stock);
  await expect(page.locator("[data-fix-img]").first()).toHaveAttribute("src", /^blob:/);
  await expect(page.locator("[data-fix-photo][aria-pressed=true]")).toHaveCount(0);
});

test("colour: a file that isn't a photo changes nothing", async ({ page }) => {
  await page.locator("[data-fix]").scrollIntoViewIfNeeded();
  const pic = page.locator("[data-fix-img]").first();
  await expect(page.locator("[data-fix-matrix]")).not.toHaveAttribute("values", /^1 0/);
  await page.locator("[data-fix-own]").setInputFiles({ name: "notes.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not a picture") });
  await page.waitForTimeout(300);
  await expect(pic).toHaveAttribute("src", "/assets/photo/green-reef.webp"); await expect(page.locator("[data-fix-photo][aria-pressed=true]")).toHaveCount(1);
});

test("globe: plays the journey to its end, and stops when asked", async ({ page }) => {
  const play = page.locator("[data-globe-play]"), now = page.locator("[data-globe-now]");
  await play.click(); await expect(play).toHaveText(t.globe.stop); await expect(now).toContainText(t.globe.stops[0]); await expect(page.locator("[data-globe]")).toBeInViewport({ ratio: 0.8 });
  await play.click(); await expect(play).toHaveText(t.globe.play);
  await play.click(); await expect(now).toContainText(t.globe.stops[1], { timeout: 15_000 });
  const globe = await page.locator("[data-globe]").boundingBox();
  await page.mouse.move(globe.x + globe.width / 2, globe.y + globe.height / 2); await page.mouse.down(); await page.mouse.move(globe.x + globe.width / 2 + 60, globe.y + globe.height / 2, { steps: 3 }); await page.mouse.up();
  await expect(play).toHaveText(t.globe.play);
});

test("torch: lighting them all earns the medal", async ({ page }) => {
  await page.locator("[data-torch-all]").click();
  await expect(page.locator("[data-torch-score]")).toHaveText(t.torch.found.replace("{n}", 10).replace("{x}", 10));
  await expect(page.locator("[data-medal]")).toBeVisible();
});

test("torch: the light finds what it rests on", async ({ page, isMobile }) => {
  test.skip(isMobile);
  const animal = page.locator("[data-dark]").nth(5); await animal.scrollIntoViewIfNeeded(); const r = await animal.boundingBox();
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await page.mouse.move(r.x + r.width / 2 + 2, r.y + r.height / 2);
  await expect(animal).toHaveClass(/is-lit/);
});

test("quiz: a wrong answer can be tried again, a right one ends it", async ({ page }) => {
  await page.locator("[data-quiz]").scrollIntoViewIfNeeded();
  const answers = page.locator("[data-quiz-answers] button"), said = page.locator("[data-quiz-said]"), right = t.signals.turtle.t;
  await expect(answers).toHaveCount(4);
  const wrong = answers.filter({ hasNotText: right }).first(), name = await wrong.textContent(); await wrong.click();
  await expect(said).toHaveText(t.plan.quiz_wrong.replace("{x}", name));
  await answers.filter({ hasText: new RegExp(`^${right}$`) }).click(); await expect(said).toHaveText(t.plan.quiz_right.replace("{x}", right));
  await expect(answers.first()).toBeDisabled();
  await page.locator("[data-quiz-next]").click(); await expect(said).toBeEmpty(); await expect(answers).toHaveCount(4); await expect(answers.first()).toBeEnabled();
});

test("planner: deeper is shorter, nitrox is longer and shallower", async ({ page }) => {
  const float = page.locator("[data-planner-float]"), time = page.locator("[data-planner-time]"), at = async () => +(await time.textContent());
  const air = await at(); await float.focus(); await page.keyboard.press("PageDown"); expect(await at()).toBeLessThan(air); await page.keyboard.press("PageUp");
  await page.locator("[data-o2='0.32']").click(); expect(await at()).toBeGreaterThan(air);
  await float.focus(); await page.keyboard.press("End"); await expect(page.locator("[data-planner-label]")).toHaveText(t.plan.planner_deep); await expect(time).toHaveText("–");
  await page.keyboard.press("Home"); await expect(time).toHaveText("200+"); await expect(page.locator("[data-planner-label]")).toHaveText(t.plan.planner_label);
});

test("devices, questions and cards respond", async ({ page }) => {
  await page.locator("[data-view='2']").click(); await expect(page.locator("[data-set='2']")).toHaveClass(/is-on/); await expect(page.locator("[data-set].is-on")).toHaveCount(1);
  await page.locator("[data-ask] button").nth(1).click(); await expect(page.locator("[data-ask-out]")).toHaveText(t.more.ask.a[1]);
  const first = page.locator("[data-fan] .cert").first(), front = page.locator('[data-fan] .cert[tabindex="0"]');
  await expect(first).toHaveAttribute("tabindex", "0"); await first.click(); await expect(first).toHaveAttribute("tabindex", "-1"); await expect(front).toHaveCount(1);
  for (let i = 0; i < 4; i++) await front.click({ force: true }); // As fast as a finger can
  await page.waitForTimeout(500); await expect(front).toHaveCount(1);
});

test("the questions open and close", async ({ page }) => {
  const qa = page.locator("#faq details").first(); await expect(qa.locator("p")).toBeHidden(); await qa.locator("summary").click(); await expect(qa.locator("p")).toBeVisible();
});

test.describe("with the globe's map out of reach", () => {
  test.use({ broken: /globe\.json/ });
  test("the page carries on", async ({ page }) => {
    await page.locator("[data-globe]").scrollIntoViewIfNeeded(); await page.waitForTimeout(300);
    await page.locator("[data-torch-all]").click(); await expect(page.locator("[data-medal]")).toBeVisible();
  });
});

test.describe("with less motion asked for", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  test("nothing plays by itself", async ({ page }) => {
    await page.locator("[data-replay]").scrollIntoViewIfNeeded(); const at = await page.locator("[data-now-depth]").textContent();
    await page.waitForTimeout(500); await expect(page.locator("[data-now-depth]")).toHaveText(at);
    await page.locator("[data-ask] button").nth(2).click(); await expect(page.locator("[data-ask-out]")).toHaveText(t.more.ask.a[2], { timeout: 200 });
    await expect.poll(() => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length)).toBe(0);
  });
});

test("surface: the still of the sea is there and its waterline meets the words", async ({ page }) => {
  const still = page.locator("[data-surface] img");
  await expect.poll(() => still.evaluate((i) => i.complete && i.naturalWidth)).toBeGreaterThan(1000);
  const [box, line, tall] = [await still.boundingBox(), await page.locator("[data-waterline]").boundingBox(), await page.evaluate(() => matchMedia("(max-aspect-ratio: 1/1)").matches)];
  expect(Math.abs(box.y + box.height * (tall ? 0.45 : 0.5) - line.y)).toBeLessThan(2);
  const width = await page.evaluate(() => document.documentElement.clientWidth);
  expect(box.x).toBeLessThanOrEqual(1); expect(box.x + box.width).toBeGreaterThanOrEqual(width - 1); expect(box.y).toBeLessThanOrEqual(1);
});

test.describe("with less motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  test("surface: stays a still", async ({ page }) => {
    await page.waitForTimeout(1500); await expect(page.locator("[data-surface] video")).toHaveCount(0); await expect(page.locator("[data-surface] img")).toBeVisible();
  });
});

test.describe("with the film out of reach", () => {
  test.use({ broken: /assets\/sea\/.*mp4/ });
  test("surface: the still stays and nothing breaks", async ({ page }) => {
    await page.waitForTimeout(1500); await expect(page.locator("[data-surface] img")).toBeVisible();
  });
});
