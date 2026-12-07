// Renders favicon.png (96px), apple-touch-icon.png (180px) and assets/icon-256.png from favicon.svg.
//   node scripts/render-icons.js    (needs Playwright)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const root = path.join(__dirname, '..');
  const svg = fs.readFileSync(path.join(root, 'favicon.svg'), 'utf8');
  const browser = await chromium.launch();
  for (const [file, size, fullBleed] of [['favicon.png', 96, false], ['apple-touch-icon.png', 180, true], ['assets/icon-256.png', 256, false]]) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    // The touch icon is full-bleed (iOS rounds the corners itself), so drop the rounded clip.
    const body = fullBleed ? svg.replace('clip-path="url(#round)"', '') : svg;
    await page.setContent(`<style>html,body{margin:0;background:transparent}svg{width:${size}px;height:${size}px;display:block}</style>${body}`);
    await page.screenshot({ path: path.join(root, file), omitBackground: true });
    await page.close();
  }
  await browser.close();
})();
