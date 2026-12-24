// The features, dive computers, hand signals, support and credits pages.
import { expect, test, words } from "./site.mjs";
const t = words("en");

test("features: typing and chapters narrow the list", async ({ page }) => {
  await page.goto("/features/");
  const n = page.locator("[data-filter-n]"), some = page.locator("[data-feature]:visible"), all = await some.count();
  await expect(n).toHaveText(t.chapters.count.replace("{n}", all));
  await page.locator("[data-filter]").fill("siri"); await expect(n).not.toHaveText(new RegExp(`^${all} `)); await expect(some.first()).toContainText(/siri/i);
  await page.locator("[data-filter]").fill("zzzz"); await expect(n).toHaveText(t.chapters.none); await expect(some).toHaveCount(0);
  await page.locator("[data-filter]").fill(""); await page.locator("[data-chapter=planning]").click();
  await expect(page.locator("[data-group]:visible")).toHaveCount(1); await expect(page.locator("[data-chapter=planning]")).toHaveAttribute("aria-pressed", "true");
  await some.first().locator("a").click(); await expect(page).toHaveURL(/features\/planning\/#/);
});

test("dive computers: found by maker, model or both, whatever the accents", async ({ page }) => {
  await page.goto("/features/dive-computers/");
  const q = page.locator("[data-models-q]"), some = page.locator("[data-maker] li:visible"), n = page.locator("[data-models-n]");
  await q.fill("shearwater perdix"); await expect(some.first()).toContainText(/perdix/i); await expect(page.locator("[data-maker]:visible")).toHaveCount(1);
  await q.fill("SHÉARWATER"); await expect(some.first()).toBeVisible();
  await q.fill("toaster"); await expect(n).toHaveText(t.computers.none); await expect(some).toHaveCount(0);
  await q.fill(""); await expect(some.first()).toBeVisible();
});

test("hand signals: watch, slow, flip, filter and link", async ({ page }) => {
  await page.goto("/hand-signals/");
  const video = page.locator("[data-video]"), signals = page.locator("[data-sig]");
  await signals.nth(4).locator("button").click(); const id = await signals.nth(4).getAttribute("data-sig");
  await expect(page).toHaveURL(new RegExp(`#${id}$`)); await expect(video).toHaveAttribute("src", `/assets/signals/${id}.mp4`); await expect(page.locator("[data-title]")).toHaveText(t.signals[id].t);
  await page.locator(".theatre [data-speed]").click(); expect(await video.evaluate((v) => v.defaultPlaybackRate)).toBe(0.5); await expect(page.locator(".theatre [data-speed]")).toHaveText(t.signalpage.normal);
  await page.locator("[data-flip]").click(); expect(await video.evaluate((v) => v.style.transform)).toBe("scaleX(-1)");
  await page.locator("[data-g=air]").click(); expect(await page.locator("[data-sig]:visible").count()).toBe(await page.locator("[data-group=air]").count());
  await page.goto("about:blank"); await page.goto("/hand-signals/#shark"); await expect(page.locator("[data-title]")).toHaveText(t.signals.shark.t);
});

test("hand signals: the practice runs ten and gives a score", async ({ page }) => {
  await page.goto("/hand-signals/"); await page.locator("[data-practise]").click();
  const n = page.locator("[data-n]"), answers = page.locator("[data-answers] button"), go = page.locator("[data-quiz-go]");
  for (let i = 1; i <= 10; i++) {
    await expect(n).toHaveText(t.signalpage.question.replace("{n}", i).replace("{x}", 10)); await expect(answers).toHaveCount(4);
    // The clip's own name gives the answer away to a test.
    const id = (await page.locator("[data-video]").getAttribute("src")).match(/(\w+)\.mp4/)[1];
    if (i === 1) { await answers.filter({ hasNotText: t.signals[id].t }).first().click(); await expect(page.locator("[data-how]")).not.toBeEmpty(); }
    await answers.getByText(t.signals[id].t, { exact: true }).click(); await go.click();
  }
  await expect(page.locator("[data-title]")).toHaveText("9 out of 10"); await expect(page.locator("[data-how]")).toHaveText(t.signalpage.score_most);
  await go.click(); await expect(answers).toHaveCount(4); await page.locator("[data-quiz-stop]").click(); await expect(answers.first()).toBeHidden(); await expect(page.locator("[data-title]")).toHaveText(t.signals.ok.t);
});

test.describe("support", () => {
  const write = async (page, message, email = "") => { await page.goto("/support/"); await page.locator("[name=message]").fill(message); await page.locator("[name=email]").fill(email); await page.locator("[data-send]").click(); };
  const status = (page) => page.locator("[data-status]");

  test("a message is sent once, with where it came from", async ({ page, seen }) => {
    await page.goto("/support/"); await page.locator(".kind", { hasText: t.support.kind_bug }).click();
    await page.locator("[name=message]").fill("  The map is upside down.  "); await page.locator("[name=email]").fill("diver@example.com");
    await page.locator("[data-send]").dblclick(); await expect(status(page)).toHaveText(t.support.sent);
    expect(seen.sent).toHaveLength(1); expect(seen.sent[0]).toMatchObject({ kind: "bug", message: "The map is upside down.", email: "diver@example.com", website: "", lang: "en" }); expect(seen.sent[0].context).toContain("/support/");
    await expect(page.locator("[name=message]")).toHaveValue("");
  });
  test("too little, or a bad address, is pointed out and not sent", async ({ page, seen }) => {
    await write(page, "  a "); await expect(status(page)).toHaveText(t.support.too_short); await expect(page.locator("[name=message]")).toBeFocused();
    for (const bad of ["diver", "diver@", "a b@c.de", "diver@example"]) { await write(page, "Hello there", bad); await expect(status(page)).toHaveText(t.support.bad_email); }
    expect(seen.sent).toEqual([]);
  });
  for (const how of ["refuses", "offline"]) test.describe(`when the server ${how}`, () => {
    test.use({ support: how });
    test("says so, keeps the words and offers the address", async ({ page }) => {
      await write(page, "Hello there"); await expect(status(page)).toContainText("support@divelore.app"); await expect(page.locator("[name=message]")).toHaveValue("Hello there"); await expect(page.locator("[data-send]")).toBeEnabled();
    });
  });
});

test("credits: listed, searched and longer as you scroll", async ({ page }) => {
  await page.goto("/credits/");
  const list = page.locator("[data-credits] li"); await expect(list).toHaveCount(60);
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await expect.poll(() => list.count()).toBeGreaterThan(100);
  await page.locator("[data-credits-q]").fill("turtle"); await expect(list.first()).toContainText(/turtle/i);
  await page.locator("[data-credits-q]").fill("zzzzqq"); await expect(list).toHaveCount(0);
});
test.describe("credits with a poor signal", () => {
  test.use({ broken: /credits\.json/ });
  test("don't claim to be loading for ever", async ({ page }) => { await page.goto("/credits/"); await expect(page.locator("[data-credits-n]")).toHaveText(t.find.offline); });
});
