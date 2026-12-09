import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const require = createRequire(pathToFileURL("/tmp/wt-main/package.json").href);
const { chromium } = require("playwright-core");
const base = (process.argv[2] ?? "http://127.0.0.1:3215").replace(/\/$/, "");
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
for (const url of [
  "/films/the-truman-show#truman-article-duel-kitchen",
  "/films/the-truman-show?spoilers=full#truman-article-duel-kitchen",
  "/films/the-truman-show?spoilers=minor#truman-article-duel-kitchen",
  "/films/the-truman-show?spoilers=major#truman-article-duel-kitchen",
  "/films/the-truman-show?spoilers=ending#truman-article-duel-kitchen",
]) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  await page.goto(base + url, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  const state = await page.evaluate(() => {
    const target = document.getElementById("truman-article-duel-kitchen");
    return { y: Math.round(window.scrollY), max: Math.round(document.documentElement.scrollHeight - innerHeight), targetExists: Boolean(target), targetTop: target ? Math.round(target.getBoundingClientRect().top) : null, level: document.documentElement.dataset.spoilerLevel ?? null };
  });
  console.log(`${url}: y ${state.y}/${state.max}, target ${state.targetExists ? "exists, top " + state.targetTop + " px" : "absent"}, level=${state.level}`);
  await context.close();
}
await browser.close();
