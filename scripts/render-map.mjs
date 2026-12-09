// Renders assets/img/world-dots.svg, the dotted world map behind the "Map and journey" section.
// Equirectangular, 2° dots, latitudes 72°N to 56°S, so a pin's place is easy to work out:
//   x = (lon + 180) / 360 * 1000,  y = (72 - lat) / 128 * 356
// Needs d3-geo, topojson-client and world-atlas (Natural Earth, public domain):
//   npm i --no-save d3-geo topojson-client world-atlas && node scripts/render-map.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { geoContains } from "d3-geo";
import { feature } from "topojson-client";

const require = createRequire(import.meta.url);
const land = feature(JSON.parse(readFileSync(require.resolve("world-atlas/land-50m.json"), "utf8")), "land");
const W = 1000, H = 356, STEP = 2, TOP = 72, BOTTOM = -56;
const dots = [];
for (let lat = TOP - STEP / 2; lat > BOTTOM; lat -= STEP) {
  for (let lon = -180 + STEP / 2; lon < 180; lon += STEP) {
    if (geoContains(land, [lon, lat])) {
      const x = ((lon + 180) / 360) * W, y = ((TOP - lat) / (TOP - BOTTOM)) * H;
      dots.push(`M${x.toFixed(1)} ${y.toFixed(1)}h0`);
    }
  }
}
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><path d="${dots.join("")}" stroke="#fff" stroke-width="3.6" stroke-linecap="round" opacity=".5"/></svg>\n`;
writeFileSync(new URL("../assets/img/world-dots.svg", import.meta.url), svg);
console.log(dots.length, "dots,", svg.length, "bytes");
