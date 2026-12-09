// One-off read of the disclosures on the audited route (exact main tree, preview on 3215).
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const require = createRequire(pathToFileURL("/tmp/wt-main/package.json").href);
const { chromium } = require("playwright-core");
const base = "http://127.0.0.1:3215";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "ru-RU" });
const page = await context.newPage();
await page.goto(`${base}/films/the-truman-show?spoilers=full`, { timeout: 30000 });
await page.waitForLoadState("networkidle", { timeout: 15000 });
await page.waitForFunction(() => !document.querySelector('#truman-comparison input[type="radio"]')?.disabled, null, { timeout: 15000 });
const info = await page.evaluate(() => {
  const rect = el => { const r = el.getBoundingClientRect(); return { docTop: Math.round((r.top + scrollY) * 100) / 100, height: Math.round(r.height * 100) / 100 }; };
  const describe = el => ({ id: el.id, className: el.className, open: el.open, ...rect(el), summary: el.querySelector("summary") ? rect(el.querySelector("summary")) : null });
  return {
    innerHeight,
    scrollPaddingTop: getComputedStyle(document.documentElement).scrollPaddingTop,
    articleAnalysis: [...document.querySelectorAll(".articleAnalysis")].map(describe),
    articleQualifications: [...document.querySelectorAll(".articleQualifications")].map(describe),
    verdictContext: [...document.querySelectorAll("details.articleVerdictContext")].map(describe),
    lastSection: (() => { const s = [...document.querySelectorAll(".articleSection")]; return s.length ? { id: s[s.length - 1].id, ...rect(s[s.length - 1]) } : null; })(),
  };
});
console.log(JSON.stringify(info, null, 1));
await browser.close();
