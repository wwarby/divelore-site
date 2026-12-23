// Renders the share image and the icons from the app icon master (assets/img/icon.svg, the app
// repo's design/icons/icon.svg "Through the mask"):
//   assets/img/og.jpg (1200 × 630, the home page's own surface), favicon.png (96), apple-touch-icon.png (180)
// and writes favicon.svg (the same artwork with rounded corners). Needs Playwright and a build:  bundle exec jekyll build && node scripts/render-images.mjs
import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const site = join(root, "_site");
const types = { ".html": "text/html", ".css": "text/css", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff2": "font/woff2", ".png": "image/png", ".js": "text/javascript", ".json": "application/json" };
const server = createServer((req, res) => {
  const path = decodeURIComponent(req.url.split("?")[0]);
  const file = join(site, path.endsWith("/") ? path + "index.html" : path);
  try { res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" }); res.end(readFileSync(file)); }
  catch { res.writeHead(404); res.end(); }
}).listen(4173);

const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
// The share image is the top of the home page without its buttons, with the living sea running.
const og = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await og.goto("http://localhost:4173/", { waitUntil: "load" });
await og.addStyleTag({ content: `.nav,.rope,.hero__down,.hero .get,.hero .lede,.hero__phone{display:none!important}.hero{--line:270px!important}.hero__title{font-size:118px!important}.s-turtle{left:700px!important;top:300px!important;width:430px!important}.s-whale,.s-tang{display:none!important}` });
await og.evaluate(() => { dispatchEvent(new Event("resize")); });
await og.waitForTimeout(4000);
await og.screenshot({ path: join(root, "assets/img/og.jpg"), type: "jpeg", quality: 88 });
const svg = readFileSync(join(root, "assets/img/icon.svg"), "utf8");
for (const [file, size, round] of [["favicon.png", 96, true], ["apple-touch-icon.png", 180, false]]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  // The favicon gets the app's rounded corners; iOS rounds the touch icon itself.
  await page.setContent(`<style>html,body{margin:0;background:transparent}svg{width:${size}px;height:${size}px;display:block;${round ? `border-radius:${size * 0.225}px` : ""}}</style>${svg}`);
  await page.screenshot({ path: join(root, file), omitBackground: true });
}
// The SVG favicon is the same artwork clipped to the app's rounded corners (rx 229 of 1024).
writeFileSync(join(root, "favicon.svg"), svg
  .replace("renders the PNGs. -->", "renders the PNGs.\n     This website favicon copy has rounded corners (rx 229, as an app icon); assets/img/icon.svg stays square and CSS rounds it. -->")
  .replace("</defs>", '<clipPath id="round"><rect width="1024" height="1024" rx="229"/></clipPath></defs><g clip-path="url(#round)">')
  .replace(/(<metadata>|<\/svg>)/, "</g>$1"));
await browser.close();
server.close();
console.log("rendered og.jpg, favicon.png, apple-touch-icon.png, favicon.svg");
