// The parts every page has: the bar, the menu, languages, prices, the sea and the statistics.
import { expect, test, words } from "./site.mjs";

test("the menu opens, closes and lets go of the keyboard", async ({ page }) => {
  await page.goto("/features/");
  const menu = page.locator("#menu"), button = page.locator("[data-menu]");
  if (!(await button.isVisible())) { await expect(menu).toBeVisible(); return; }
  await expect(menu).toBeHidden();
  await button.click();
  await expect(menu).toBeVisible(); await expect(button).toHaveAttribute("aria-expanded", "true"); await expect(button).toHaveAccessibleName("Close");
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden(); await expect(button).toBeFocused();
  await button.click(); await expect(menu).toBeVisible();
  const panel = await menu.boundingBox(); await page.mouse.click(5, panel.y + panel.height + 20); // Anywhere outside it
  await expect(menu).toBeHidden();
  await button.click(); await menu.getByRole("link", { name: "Hand signals" }).click();
  await expect(page).toHaveURL("https://divelore.app/hand-signals/");
});

test("the bar slides away going down and returns going up", async ({ page }) => {
  await page.goto("/");
  const nav = page.locator("[data-nav]");
  await page.evaluate(() => scrollTo(0, 1600)); await expect(nav).toHaveClass(/is-away/);
  await page.evaluate(() => scrollTo(0, 1300)); await expect(nav).not.toHaveClass(/is-away/);
});

test("a link within the page goes there, and Back comes back", async ({ page }) => {
  await page.goto("/");
  await page.locator(".hero__down").click();
  await expect(page).toHaveURL(/#find$/);
  await expect(page.locator("#find h2")).toBeInViewport();
  await page.goBack();
  await expect(page).toHaveURL("https://divelore.app/");
});

test("the depth grows on the way down @sea", async ({ page }) => {
  await page.goto("/");
  const depth = page.locator("[data-depth]").first();
  await expect(depth).toHaveText("0");
  await page.locator("#world").evaluate((el) => el.scrollIntoView({ block: "center" }));
  await expect(depth).toHaveText(/^2\d$/);
});

test.describe("languages", () => {
  for (const [locale, to] of [["fr-FR", "/fr/"], ["fr-CA", "/fr-ca/"], ["de-AT", "/de/"], ["es-MX", "/es-419/"], ["es-ES", "/es/"], ["pt-BR", "/pt-br/"], ["pt-PT", "/pt-pt/"], ["zh-CN", "/zh-hans/"], ["zh-TW", "/zh-hant/"], ["zh-HK", "/zh-hk/"], ["nb-NO", "/no/"], ["he-IL", "/he/"], ["en-US", "/"], ["eo", "/"]]) test.describe(locale, () => {
    test.use({ locale });
    test(`a first visit in ${locale} opens ${to}`, async ({ page }) => {
      await page.goto("/hand-signals/?utm_source=x#shark");
      await expect(page).toHaveURL(`https://divelore.app${to}hand-signals/?utm_source=x#shark`);
    });
  });

  const menu = async (page) => { const open = page.locator("[data-menu]"); if (await open.isVisible()) await open.click(); return page.locator("[data-lang-menu]"); };
  test("a chosen language is kept, and wins over the browser's", async ({ page }) => {
    await page.goto("/support/");
    await (await menu(page)).selectOption({ label: "Français (France)" }); await expect(page).toHaveURL("https://divelore.app/fr/support/");
    await page.goto("/"); await expect(page).toHaveURL("https://divelore.app/fr/");
    await (await menu(page)).selectOption({ label: "English" }); await expect(page).toHaveURL("https://divelore.app/");
    await page.reload(); await expect(page).toHaveURL("https://divelore.app/");
  });

  test("the list at the bottom does the same", async ({ page }) => {
    await page.goto("/fr/hand-signals/");
    for (const [name, to] of [["Deutsch", "/de/"], ["العربية", "/ar/"], ["English", "/"]]) {
      await page.locator(".tongues summary").click(); await page.locator(".tongues").getByRole("link", { name, exact: true }).click();
      await expect(page).toHaveURL(`https://divelore.app${to}hand-signals/`); await page.goto("/hand-signals/"); await expect(page).toHaveURL(`https://divelore.app${to}hand-signals/`);
    }
  });

  test.describe("search engines", () => {
    test.use({ locale: "fr-FR", userAgent: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" });
    test("see each page at its own address", async ({ page }) => { await page.goto("/"); await expect(page).toHaveURL("https://divelore.app/"); await expect(page.locator("html")).toHaveAttribute("lang", "en"); });
  });
});

test.describe("prices", () => {
  const cases = [["en-GB", "Europe/London", /£24\.99/, /£3\.99/], ["en-US", "America/New_York", /\$29\.99/, /\$3\.99/], ["en-GB", "Asia/Tokyo", /£24\.99/, /£3\.99/], ["en-AU", "Australia/Sydney", /\$29\.99/, /\$3\.99/]];
  for (const [locale, timezoneId, yearly, monthly] of cases) test.describe(`${locale} in ${timezoneId}`, () => {
    test.use({ locale, timezoneId });
    test("are the visitor's", async ({ page }) => {
      await page.goto("/");
      await expect(page.locator('#price .js-price[data-plan="yearly"]').first()).toHaveText(yearly);
      await expect(page.locator('#price .js-price[data-plan="monthly"]').first()).toHaveText(monthly);
    });
  });
});

test.describe("a browser that keeps nothing", () => {
  test("storage that throws stops nothing", async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(window, "localStorage", { get() { throw new DOMException("no", "SecurityError"); } }));
    await page.goto("/privacy/");
    await expect(page.locator("[data-opt-status]")).not.toBeEmpty();
    await page.locator(".tongues summary").click(); await page.locator(".tongues").getByRole("link", { name: "Deutsch" }).click();
    await expect(page).toHaveURL("https://divelore.app/de/privacy/");
  });
});

test("the visitor can stop being counted, and start again", async ({ page }) => {
  await page.goto("/privacy/");
  const status = page.locator("[data-opt-status]"), out = page.locator("[data-analytics-opt-out]"), back = page.locator("[data-analytics-opt-in]");
  const counted = await status.textContent();
  await page.evaluate(() => scrollTo(0, 900)); // The depth changing once broke this
  await page.waitForTimeout(150);
  await out.click();
  await expect(status).not.toHaveText(counted); await expect(out).toBeHidden(); await expect(back).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("usage-analytics-opt-out"))).toBe("1");
  await page.reload(); await expect(back).toBeVisible();
  await back.click(); await expect(status).toHaveText(counted);
});

test.describe("the sea @sea", () => {
  const drawn = (page) => page.evaluate(() => document.documentElement.classList.contains("gl"));

  test("is drawn where there is WebGL, and is a plain picture elsewhere", async ({ page }) => {
    await page.goto("/");
    if (await drawn(page)) await expect(page.locator("#water")).toBeVisible();
    else { await expect(page.locator("#water")).toBeHidden(); await expect(page.locator("[data-swim] img").first()).toBeAttached(); }
  });

  test("every program it draws with starts, and only a few bubbles rise", async ({ page }) => {
    await page.addInitScript(() => {
      window.__failed = []; window.__drawn = 0; window.__most = 0;
      for (const kind of [WebGLRenderingContext, WebGL2RenderingContext]) {
        const link = kind.prototype.linkProgram;
        kind.prototype.linkProgram = function (p) { link.call(this, p); if (!this.getProgramParameter(p, this.LINK_STATUS)) window.__failed.push(this.getProgramInfoLog(p)); };
      }
      const { clear, drawElements, useProgram } = WebGL2RenderingContext.prototype; let bubble = false;
      WebGL2RenderingContext.prototype.useProgram = function (p) { bubble = !this.getUniformLocation(p, "yaw"); useProgram.call(this, p); };
      WebGL2RenderingContext.prototype.clear = function (b) { window.__most = Math.max(window.__most, window.__drawn); window.__drawn = 0; clear.call(this, b); };
      WebGL2RenderingContext.prototype.drawElements = function (...a) { if (bubble) window.__drawn++; drawElements.apply(this, a); };
    });
    await page.goto("/");
    if (test.info().project.name === "sea") await expect.poll(() => drawn(page)).toBe(true); else test.skip(!(await drawn(page)), "no graphics card here");
    await page.locator("#world").scrollIntoViewIfNeeded();
    // Fewer at the top of the page, where most of the window is sky.
    await expect.poll(() => page.evaluate(() => window.__most)).toBeGreaterThan(2);
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => window.__failed)).toEqual([]);
    expect(await page.evaluate(() => window.__most)).toBeLessThan(13);
  });

  test("stays still for people who ask for less motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    expect(await drawn(page)).toBe(false);
    await expect(page.locator("[data-swim] img").first()).toBeAttached();
  });

  test("falls back to the plain picture if the graphics card gives up, and comes back", async ({ page }) => {
    await page.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { const c = get.call(this, kind, ...rest); if (c && /webgl/.test(kind)) (window.__gl ??= {})[this.id] = c; return c; };
    });
    await page.goto("/");
    if (test.info().project.name === "sea") await expect.poll(() => drawn(page)).toBe(true); else test.skip(!(await drawn(page)), "no graphics card here");
    await page.evaluate(() => { window.__lose = window.__gl.water.getExtension("WEBGL_lose_context"); window.__lose.loseContext(); });
    await expect.poll(() => drawn(page)).toBe(false);
    await expect(page.locator("[data-swim] img").first()).toBeAttached();
    await page.evaluate(() => window.__lose.restoreContext());
    await expect.poll(() => drawn(page)).toBe(true);
  });

  test("survives the window changing size", async ({ page, isMobile }) => {
    test.skip(isMobile);
    await page.goto("/");
    for (const [width, height] of [[400, 700], [1600, 900], [900, 500]]) { await page.setViewportSize({ width, height }); await page.waitForTimeout(120); }
    await expect(page.locator("h1")).toBeVisible();
  });
});

test("the page works before, or without, our statistics", async ({ page, context }) => {
  await context.route("https://i.wwarby.com/s.js", (r) => r.abort());
  await page.goto("/");
  await page.locator("[data-log-save]").click();
  await expect(page.locator("[data-log-saved]")).toHaveText(words("en").log.saved);
});
