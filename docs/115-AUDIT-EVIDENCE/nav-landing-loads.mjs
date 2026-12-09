// (1) Same pages as real full-page loads with a hash: where do they land?
// (2) Client-side entry into the article from a hash link that already exists on the source page.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const require = createRequire(pathToFileURL("/tmp/wt-main/package.json").href);
const { chromium } = require("playwright-core");
const base = (process.argv[2] ?? "http://127.0.0.1:3215").replace(/\/$/, "");
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
const loads = [
  { id: "direct /", url: "/", expect: "top" },
  { id: "direct /#films", url: "/#films", expect: "#films (document position 624)" },
  { id: "direct /methodology", url: "/methodology", expect: "top" },
  { id: "direct /films", url: "/films", expect: "top" },
  { id: "direct /films/the-truman-show", url: "/films/the-truman-show", expect: "top" },
  { id: "direct /films/the-truman-show?spoilers=full", url: "/films/the-truman-show?spoilers=full", expect: "top" },
  { id: "direct /films/the-truman-show#truman-article-duel-kitchen", url: "/films/the-truman-show#truman-article-duel-kitchen", expect: "chapter (mid-article)" },
  { id: "direct /films/the-truman-show/dive?act=sirius&spoilers=full", url: "/films/the-truman-show/dive?act=sirius&spoilers=full", expect: "top" },
  { id: "direct /films/the-truman-show/study/...", url: "/films/the-truman-show/study/duel-kitchen?spoilers=full", expect: "top or 404" },
];
for (const load of loads) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const response = await page.goto(base + load.url, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  const state = await page.evaluate(() => {
    const target = location.hash ? document.getElementById(location.hash.slice(1)) : null;
    return { y: Math.round(window.scrollY), max: Math.round(document.documentElement.scrollHeight - innerHeight), targetTop: target ? Math.round(target.getBoundingClientRect().top) : null };
  });
  const verdict = state.y >= state.max - 2 ? "BOTTOM" : state.y <= 2 ? "TOP" : "elsewhere";
  console.log(`load  ${load.id} (${response.status()}): y ${state.y}/${state.max} ${verdict}${state.targetTop !== null ? ", target top " + state.targetTop + " px" : ""}  [expected: ${load.expect}]`);
  await context.close();
}
const article = "/films/the-truman-show?spoilers=full";
const entries = [
  { id: "article -> #truman-article-verdict", source: article, href: "#truman-article-verdict" },
  { id: "article -> #film-evidence-appendix", source: article, href: "#film-evidence-appendix" },
  { id: "article -> #film-evidence-appendix (collapsed)", source: "/films/the-truman-show", href: "#film-evidence-appendix" },
  { id: "article -> #top", source: article, href: "#top" },
];
for (const entry of entries) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  await page.goto(base + entry.source, { waitUntil: "networkidle" });
  await page.waitForTimeout(500);
  const hrefs = await page.evaluate(() => [...document.querySelectorAll("a[href^='#']")].map(el => el.getAttribute("href")));
  const sourceY = await page.evaluate(() => Math.round(window.scrollY));
  const result = await page.evaluate(async href => {
    const link = document.createElement("a");
    link.href = href; link.textContent = "probe"; link.style.cssText = "position:fixed;top:40px;left:40px;z-index:99999;background:#000;color:#fff;padding:6px";
    document.body.appendChild(link);
    link.click();
    const first = Math.round(window.scrollY);
    await new Promise(resolve => setTimeout(resolve, 3500));
    link.remove();
    return { first, final: Math.round(window.scrollY), max: Math.round(document.documentElement.scrollHeight - innerHeight), hash: location.hash };
  }, entry.href);
  const verdict = result.final >= result.max - 2 ? "BOTTOM" : result.final <= 2 ? "TOP" : "elsewhere";
  console.log(`hash  ${entry.id} (source y ${sourceY}): immediately ${result.first}, final ${result.final}/${result.max} ${verdict}, hash ${result.hash} | #links on page: ${hrefs.length}`);
  await context.close();
}
await browser.close();
