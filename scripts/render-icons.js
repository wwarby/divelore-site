// Renders favicon.png (96px) and apple-touch-icon.png (180px) from favicon.svg.
//   node scripts/render-icons.js    (needs Playwright)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const root = path.join(__dirname, '..');
  const svg = fs.readFileSync(path.join(root, 'favicon.svg'), 'utf8');
  const browser = await chromium.launch();
  for (const [file, size, pad] of [['favicon.png', 96, 0], ['apple-touch-icon.png', 180, 1]]) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    // The touch icon is full-bleed (iOS rounds the corners itself), so drop the rounded rect inset.
    const body = pad ? svg.replace('x="2" y="2" width="60" height="60" rx="15"', 'x="0" y="0" width="64" height="64" rx="0"') : svg;
    await page.setContent(`<style>html,body{margin:0;background:transparent}svg{width:${size}px;height:${size}px;display:block}</style>${body}`);
    await page.screenshot({ path: path.join(root, file), omitBackground: true });
    await page.close();
  }
  await browser.close();
})();
