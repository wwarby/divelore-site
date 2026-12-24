// What every browser test shares: the built site served at its real address, everything outside it stood in for, and
// a check after each test that nothing went wrong unseen (a script error, a missing file, a call to a stranger).
import { test as base, expect } from "@playwright/test";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { load as yaml } from "js-yaml";

export { expect };
export const ORIGIN = "https://divelore.app";
const ROOT = fileURLToPath(new URL("../../", import.meta.url)), BUILT = join(ROOT, "_site"), LIVE = !!process.env.LIVE;
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".ico": "image/x-icon", ".woff2": "font/woff2", ".mp4": "video/mp4", ".xml": "application/xml", ".txt": "text/plain" };
const PIXEL = readFileSync(join(BUILT, "favicon.png"));
const ANYONE = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };

export const languages = yaml(readFileSync(join(ROOT, "_data/languages.yml"), "utf8")).filter((l) => l.enabled).map((l) => ({ ...l, code: String(l.code), base: l.slug ? `/${l.slug}` : "" }));
export const words = (code) => yaml(readFileSync(join(ROOT, `_data/i18n/${code}.yml`), "utf8"));
export const PAGES = ["", "features/", "features/logbook/", "features/sea-life/", "features/dive-computers/", "features/planning/", "features/stats-and-map/", "features/sharing/", "features/your-data/", "features/devices/", "sea-life/", "hand-signals/", "support/", "privacy/", "terms/", "licence/", "credits/"];

// As GitHub Pages serves it: folders by their index.html, and 404.html for anything missing.
function serve(route) {
  const path = decodeURIComponent(new URL(route.request().url()).pathname);
  let file = normalize(join(BUILT, path));
  if (!file.startsWith(BUILT)) return route.abort();
  if (path.endsWith("/")) file = join(file, "index.html");
  const found = existsSync(file) && statSync(file).isFile();
  if (!found) file = join(BUILT, "404.html");
  return route.fulfill({ status: found ? 200 : 404, contentType: TYPES[extname(file)] || "application/octet-stream", headers: ANYONE, body: readFileSync(file) });
}

export const test = base.extend({
  // Addresses that fail, as they would with a bad signal: a regular expression.
  broken: [undefined, { option: true }],
  // The support inbox: "works", "refuses" (a server error) or "offline".
  support: ["works", { option: true }],
  // Runs for every test, whether it asks for it or not, or its pages would come from the live site.
  seen: [async ({ context, page, broken, support }, use, info) => {
    const seen = { problems: [], strangers: [], sent: [], tracked: [], expects: [] };
    // The site leaves the moving sea out where there's no graphics card. This machine has none, so one project says it has.
    if (info.project.name === "sea") await context.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, options) { return get.call(this, kind, options && { ...options, failIfMajorPerformanceCaveat: false }); };
      const ask = WebGLRenderingContext.prototype.getExtension;
      WebGLRenderingContext.prototype.getExtension = function (name) { return name === "WEBGL_debug_renderer_info" ? null : ask.call(this, name); };
    });
    await context.exposeFunction("__track", (name, props) => seen.tracked.push({ name, ...props }));
    if (!LIVE) await context.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (["blob:", "data:"].includes(url.protocol)) return route.continue();
      if (broken?.test(url.href)) return route.abort("internetdisconnected");
      if (url.origin === ORIGIN) return serve(route);
      // Our statistics script, standing in for the real one with the parts the site calls.
      if (url.href === "https://i.wwarby.com/s.js") return route.fulfill({ contentType: "text/javascript", body: "window.usage={track:(n,p)=>window.__track(n,p||{}),optOut(){localStorage.setItem('usage-analytics-opt-out','1')},optIn(){localStorage.removeItem('usage-analytics-opt-out')}}" });
      if (url.href.startsWith("https://api.divelore.app/v1/species/cutouts/")) return route.fulfill({ contentType: "image/png", headers: ANYONE, body: PIXEL });
      if (url.href === "https://api.divelore.app/v1/support") {
        if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: ANYONE });
        if (support === "offline") return route.abort("internetdisconnected");
        seen.sent.push(route.request().postDataJSON());
        return route.fulfill({ status: support === "works" ? 200 : 500, headers: ANYONE, contentType: "application/json", body: "{}" });
      }
      seen.strangers.push(url.href);
      return route.abort();
    });
    page.on("pageerror", (e) => seen.problems.push(`script error: ${e.message}`));
    page.on("console", (m) => {
      // Missing files are caught below, with their address. 2152398850 is Firefox cancelling a font as the visitor leaves.
      // The media and WebGL lines are about the test machine, which has neither the video format nor a graphics card.
      if (["error", "warning"].includes(m.type()) && !/Failed to load resource|Loading failed for the <script>|Cross-Origin Request Blocked.*did not succeed|due to access control checks|status=2152398850|WebGL|GL Driver|GPU stall|swiftshader|media|decod|preloaded using link preload/i.test(m.text())) seen.problems.push(`console: ${m.text()}`);
    });
    page.on("response", (r) => { if (r.url().startsWith(ORIGIN) && r.status() >= 400) seen.problems.push(`${r.status()} ${r.url()}`); });
    page.on("requestfailed", (r) => {
      const why = r.failure()?.errorText ?? "";
      if (r.url().startsWith(ORIGIN) && !broken?.test(r.url()) && !/ERR_ABORTED|NS_BINDING_ABORTED|cancell?ed|\.mp4/i.test(`${why} ${r.url()}`)) seen.problems.push(`${why} ${r.url()}`);
    });
    // What the page itself would have reported to us, a promise nobody caught included.
    await context.addInitScript(() => addEventListener("unhandledrejection", (e) => console.error(`unhandled: ${e.reason}`)));
    await use(seen);
    expect(seen.problems.filter((p) => !seen.expects.some((e) => e.test(p))), "nothing went wrong unseen").toEqual([]);
    expect(seen.strangers, "the page called nobody unexpected").toEqual([]);
  }, { auto: true }],
});

/* The page is wider than its window: something sticks out, and it slides sideways on a phone. */
export const overflow = (page) => page.evaluate(() => {
  const wide = document.documentElement.scrollWidth - document.documentElement.clientWidth;
  return wide > 1 ? `${wide}px wider than the window` : "";
});
/* Scrolls to the bottom the way a reader does, so that everything that waits to be seen has run.
   The guide goes on for 2,280 animals, so 45 screens are enough. */
export async function readThrough(page) {
  await page.evaluate(async () => {
    for (let y = 0, n = 0; y < document.documentElement.scrollHeight && n < 45; y += innerHeight * 0.8, n++) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); }
  });
}
/* Moves a slider as a hand would: its value, then the event the page listens for. */
export const slide = (locator, value) => locator.evaluate((el, v) => { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); }, value);
