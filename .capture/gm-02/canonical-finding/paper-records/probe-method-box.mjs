import { chromium } from "playwright-core";
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const page = await br.newPage({ viewport: { width: 794, height: 1000 }, reducedMotion: "reduce" });
await page.goto("http://127.0.0.1:3225/methodology", { waitUntil: "load" });
await page.waitForTimeout(2200);
await page.emulateMedia({ media: "print" });
await page.waitForTimeout(400);
const r = await page.evaluate(() => {
  const list = document.querySelector(".methodologyLensList");
  if (!list) return null;
  return {
    listDisplay: getComputedStyle(list).display,
    listH: Math.round(list.getBoundingClientRect().height),
    kids: [...list.children].map((k) => ({
      tag: k.tagName.toLowerCase(), cls: String(k.className).slice(0, 40),
      h: Math.round(k.getBoundingClientRect().height),
      display: getComputedStyle(k).display, bi: getComputedStyle(k).breakInside,
      text: (k.textContent || "").trim().replace(/\s+/g, " ").slice(0, 46)
    }))
  };
});
console.log(JSON.stringify(r, null, 1));
await br.close();
