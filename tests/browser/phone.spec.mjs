// Phones: every animal has water of its own, and nothing on the page lies on anything else.
import { expect, PAGES, test } from "./site.mjs";

const LANES = ["", "features/", "features/logbook/", "features/devices/", "features/planning/", "sea-life/", "hand-signals/", "support/", "no-such-page/"];

// Everywhere an animal goes: right across the window if it crosses, its sway and wingbeats if not.
function touching() {
  const box = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top + scrollY, b: r.bottom + scrollY, w: r.width, h: r.height }; };
  const meet = (a, b) => a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1;
  const name = (e) => `${e.tagName.toLowerCase()}.${e.className} ${(e.textContent || "").trim().slice(0, 30)}`;
  const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && e.checkVisibility({ visibilityProperty: true, opacityProperty: true }); };
  const things = [...document.querySelectorAll("main :is(h1,h2,h3,p,a,button,input,label,img,video,canvas,.dev,.card,.tile)")].filter((e) => !e.closest(".swim, [data-surface]") && seen(e)); // The film of the sea is water: animals swim in front of it
  const faults = [], animals = [...document.querySelectorAll(".swim")].filter((e) => e.getBoundingClientRect().width);
  if (!animals.length) faults.push("no animals at all");
  for (const a of animals) {
    const [w, h] = getComputedStyle(a).aspectRatio.split("/").map(Number), b = box(a), tall = b.w * h / w, mid = (b.t + b.b) / 2, cross = a.dataset.path === "cross";
    const rise = tall / 2 + (cross ? tall * 0.18 : b.w * 0.05);
    const lane = { l: cross ? 0 : b.l - b.w * 0.09, r: cross ? innerWidth : b.r + b.w * 0.09, t: mid - rise, b: mid + rise };
    if (lane.l < 0 || lane.r > innerWidth) faults.push(`${a.className} leaves the window`);
    for (const e of things) if (meet(lane, box(e))) faults.push(`${a.className} touches ${name(e)}`);
  }
  for (const group of document.querySelectorAll(".stage, .duet")) {
    const devices = [...group.querySelectorAll(".dev")].filter((e) => !e.closest(".stage__set:not(.is-on)"));
    devices.forEach((a, i) => {
      const r = box(a); if (r.l < -1 || r.r > innerWidth + 1) faults.push(`${name(a)} leaves the window`);
      devices.slice(i + 1).forEach((b) => { if (meet(r, box(b))) faults.push(`${name(a)} lies on ${name(b)}`); });
    });
    // The words after them start below the last device.
    const end = Math.max(...devices.map((e) => box(e).b)); if (end > box(group).b + 1) faults.push(`${group.className} is too short for its devices`);
  }
  const face = document.querySelector(".stage .wface");
  if (face && face.scrollWidth > face.clientWidth + 1) faults.push("the Watch's face is cut off at the side");
  return faults;
}

for (const [width, height] of [[320, 568], [375, 667], [393, 852], [440, 956], [600, 900], [690, 944], [852, 393]]) test(`nothing touches an animal or a device at ${width} by ${height}`, async ({ page, seen, isMobile }) => {
  test.skip(isMobile, "sizes are tried on the computer");
  seen.expects.push(/404 https:\/\/divelore\.app\/no-such-page\//);
  await page.setViewportSize({ width, height });
  for (const path of [...LANES, "de/", "ar/"]) {
    await page.goto(`/${path}`);
    await page.evaluate(() => document.fonts.ready);
    if (width > 699) { // On its side the devices stand in a group, as on a computer
      expect((await page.evaluate(touching)).filter((f) => f.includes("touches")), path).toEqual([]);
    } else expect(await page.evaluate(touching), path).toEqual([]);
  }
});

test("every page's animals keep clear on this device's own window", async ({ page, isMobile, viewport }) => {
  test.skip(!isMobile || viewport.width > 699, "phones only");
  for (const path of PAGES) { await page.goto(`/${path}`); expect(await page.evaluate(touching), path).toEqual([]); }
});

// What the graphics card really draws, wings, fins and all, over a few minutes of swimming run at speed.
for (const path of ["", "features/", "features/devices/", "features/logbook/"]) test(`no animal swims into anything on a phone, at /${path} @sea`, async ({ page }, info) => {
  test.skip(info.project.name !== "sea", "needs the moving sea");
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 393, height: 760 });
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, options) { return get.call(this, kind, kind === "webgl2" ? { ...options, preserveDrawingBuffer: true } : options); };
    // Leave the bubbles out: they may drift behind anything.
    const { useProgram, drawElements } = WebGL2RenderingContext.prototype; let bubble = false;
    WebGL2RenderingContext.prototype.useProgram = function (p) { bubble = !this.getUniformLocation(p, "yaw"); useProgram.call(this, p); };
    WebGL2RenderingContext.prototype.drawElements = function (...a) { if (!bubble) drawElements.apply(this, a); };
    let clock = 1000; performance.now = () => clock;
    const raf = requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf(() => { clock += 350; f(clock); });
  });
  await page.goto(`/${path}`);
  await expect(page.locator("html")).toHaveClass(/swims/);
  const faults = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms)), life = document.getElementById("life"), found = [], reach = 190;
    const shot = document.createElement("canvas"); shot.width = innerWidth; shot.height = reach * 2;
    const ink = shot.getContext("2d", { willReadFrequently: true });
    for (const animal of document.querySelectorAll(".swim")) {
      if (!animal.getBoundingClientRect().width) continue;
      scrollTo(0, animal.getBoundingClientRect().top + scrollY - 300); await wait(600);
      const b = animal.getBoundingClientRect(), mid = b.top + b.height / 2; let up = 0, down = 0, seen = 0;
      for (let i = 0; i < 80; i++) {
        await wait(20); ink.clearRect(0, 0, shot.width, shot.height); ink.drawImage(life, 0, mid - reach, innerWidth, reach * 2, 0, 0, innerWidth, reach * 2);
        const d = ink.getImageData(0, 0, shot.width, shot.height).data; let any = 0;
        for (let y = 0; y < reach * 2; y += 2) for (let x = 0; x < shot.width; x += 3) if (d[(y * shot.width + x) * 4 + 3] > 40) { any = 1; up = Math.min(up, y - reach); down = Math.max(down, y - reach); }
        seen += any;
      }
      if (seen < 10) found.push(`${animal.className} hardly ever swims by`);
      for (const e of document.querySelectorAll("main :is(h1,h2,h3,p,a,button,input,.dev,.card,.chip)")) {
        const r = e.getBoundingClientRect(); if (!r.width || !e.checkVisibility()) continue;
        if (r.bottom - mid > up && r.top - mid < down) found.push(`${animal.className} reaches ${up} to ${down} and touches ${e.tagName} ${e.textContent.trim().slice(0, 30)}`);
      }
    }
    return found;
  });
  expect(faults).toEqual([]);
});
