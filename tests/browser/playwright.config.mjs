// Browser tests: the built site in real browsers, as people use it. npm run browser (see README, Tests).
// LIVE=1 runs the @live tests against https://divelore.app itself, after a push has deployed.
import { existsSync } from "node:fs";
import { chromium, defineConfig, devices, firefox, webkit } from "@playwright/test";

// Every page of every language runs once, in one browser. The living sea is drawn by the processor on a test machine, which
// is slow, so Chromium runs without WebGL, as some visitors do, and again with it for the tests marked @sea.
const exhaustive = /@exhaustive/;
const software = { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] };
const all = [
  { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } }, engine: chromium },
  { name: "sea", grep: /@sea/, use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 }, launchOptions: software }, engine: chromium },
  { name: "safari", grepInvert: exhaustive, use: { ...devices["Desktop Safari"], viewport: { width: 1280, height: 800 } }, engine: webkit },
  { name: "iphone", grepInvert: exhaustive, use: { ...devices["iPhone 15"] }, engine: webkit },
  { name: "ipad", grepInvert: exhaustive, use: { ...devices["iPad (gen 11)"] }, engine: webkit },
  { name: "android", grepInvert: exhaustive, use: { ...devices["Pixel 7"] }, engine: chromium },
  { name: "firefox", grepInvert: exhaustive, use: { ...devices["Desktop Firefox"], viewport: { width: 1100, height: 800 } }, engine: firefox },
];
// A machine without a browser says so once and tests with the rest; with none it fails, rather than pass by testing nothing.
const projects = all.filter((p) => existsSync(p.engine.executablePath()));
const missing = all.filter((p) => !projects.includes(p)).map((p) => p.name);
if (missing.length && !process.env.TEST_WORKER_INDEX) console.warn(`Not tested, browser not installed: ${missing.join(", ")} (npx playwright install)`);
if (!projects.length) throw new Error("No browser is installed: npx playwright install");

export default defineConfig({
  testDir: ".",
  outputDir: "../../scratch/test-results",
  fullyParallel: true,
  workers: process.env.WORKERS ? +process.env.WORKERS : undefined,
  retries: process.env.LIVE ? 2 : 0,
  timeout: 45_000,
  expect: { timeout: 8_000 },
  reporter: [[process.env.VERBOSE ? "list" : "dot"]],
  use: { baseURL: "https://divelore.app", locale: "en-GB", timezoneId: "Europe/London", trace: "off", serviceWorkers: "block", screenshot: "only-on-failure" },
  projects: projects.map(({ engine, ...p }) => p),
});
