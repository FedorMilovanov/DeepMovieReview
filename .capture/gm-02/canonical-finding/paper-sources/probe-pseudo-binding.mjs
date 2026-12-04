import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
for (const [route,path,sel] of [["making","/films/the-truman-show/making",".productionSourceEntry a"],["truman","/films/the-truman-show",".filmSourceList a"]]) {
  const p = await b.newPage({ viewport: { width: 680, height: 900 }, reducedMotion: "reduce" });
  await p.goto(`http://127.0.0.1:3225${path}`, { waitUntil: "load" });
  await p.waitForTimeout(1800);
  const css = '@media print{html body .appShell :where(.productionSourceEntry) > a::after, html body .appShell :where(.filmSourceList) a::after{content:attr(href);display:block;word-break:break-all}}';
  await p.addStyleTag({ content: css });
  await p.emulateMedia({ media: "print" });
  await p.waitForTimeout(300);
  const info = await p.evaluate((sel) => {
    const a = document.querySelector(sel);
    const after = getComputedStyle(a, "::after");
    const last = [...document.styleSheets].at(-1);
    let rules = [];
    try { rules = [...last.cssRules].map(r => r.cssText.slice(0, 160)); } catch (e) { rules = [String(e)]; }
    return { content: after.content.slice(0, 70), display: after.display, rules,
      ownerSheetHref: last.href, count: document.styleSheets.length };
  }, sel);
  console.log(route, JSON.stringify(info, null, 1));
  await p.close();
}
await b.close();
