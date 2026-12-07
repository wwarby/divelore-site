// Renders assets/og.png, the 1200x630 social card, from the icon and three screenshots.
//   node scripts/render-og.js    (needs Playwright; run after scripts/import-screens.py)
const { chromium } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');

const root = path.join(__dirname, '..');
const url = (p) => 'file://' + path.join(root, p);
const phone = (name, left, top, height) => `<div class="phone" style="left:${left}px;top:${top}px;height:${height}px">
  <img src="${url(`assets/screens/${name}-1200.webp`)}"></div>`;

const html = `<!doctype html><style>
  @font-face { font-family: J; font-weight: 500 800; src: url(${url('assets/fonts/plus-jakarta-sans-latin.woff2')}) format("woff2"); }
  body { margin: 0; width: 1200px; height: 630px; overflow: hidden; font-family: J;
         background: linear-gradient(180deg, #9BF1F2 0%, #3EC6E0 50%, #1386C9 100%); position: relative; }
  .icon { position: absolute; left: 80px; top: 120px; width: 170px; height: 170px; }
  h1 { position: absolute; left: 76px; top: 300px; margin: 0; font-size: 104px; font-weight: 800; letter-spacing: -.05em; color: #0B2545; }
  p { position: absolute; left: 82px; top: 422px; width: 440px; margin: 0; font-size: 30px; line-height: 1.3; font-weight: 700; color: #123A5E; }
  .phone { position: absolute; aspect-ratio: 1320 / 2868; padding: 10px; border-radius: 48px; background: #0B2545;
           box-shadow: 0 24px 40px rgba(0, 30, 70, .35); }
  .phone img { width: 100%; height: 100%; border-radius: 40px; display: block; }
</style>
<img class="icon" src="${url('assets/icon-256.png')}">
<h1>Divelore</h1><p>The dive log built around the sea life you meet.</p>
${phone('sealife', 560, 90, 600)}${phone('logbook', 760, 40, 640)}${phone('describe', 960, 110, 600)}`;

(async () => {
  const file = path.join(os.tmpdir(), 'divelore-og.html');
  fs.writeFileSync(file, html);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto('file://' + file, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(root, 'assets/og.png') });
  await browser.close();
})();
