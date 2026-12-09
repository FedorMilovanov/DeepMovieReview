import { chromium } from "playwright-core";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox","--no-zygote","--disable-gpu"] });
const snap = async (js) => { const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, javaScriptEnabled: js }); const page = await ctx.newPage(); await page.goto(process.env.BASE_URL + "/films", { waitUntil: "networkidle" }); await page.waitForTimeout(1000);
  const r = await page.evaluate(() => { const fl = document.querySelector(".filmList"); const out = []; let el = fl; while (el && el !== document.body) { let s = el.previousElementSibling; while (s) { const b = s.getBoundingClientRect(); out.push(`${s.tagName}.${String(s.className).split(" ")[0]}#${s.id} y=${Math.round(b.y)} h=${Math.round(b.height)} hidden=${s.hidden} open=${s.open ?? ""} disp=${getComputedStyle(s).display}`); s = s.previousElementSibling; } el = el.parentElement; } return out; }); await ctx.close(); return r; };
const a = await snap(false), b = await snap(true);
for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) console.log("JS-OFF:", a[i], "\nJS-ON :", b[i]);
await browser.close();
