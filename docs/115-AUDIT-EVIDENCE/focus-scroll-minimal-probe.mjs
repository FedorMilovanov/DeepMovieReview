// Minimal reproduction of the focus scroll: a sticky header inside a wrapper and
// html{scroll-padding-top}. No product code and no framework are involved.
// One Tab press from scrollY 5000 at 1440x900; the reported delta is the page scroll.
// usage: node focus-scroll-minimal-probe.mjs [headTree=/tmp/wt-1cac]
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const [headTree = "/tmp/wt-1cac"] = process.argv.slice(2);
const require = createRequire(pathToFileURL(`${headTree}/package.json`).href);
const { chromium } = require("playwright-core");
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const page = ({ padding = "0", wrapper = "", header = "sticky", behavior = "" }) =>
  `<!doctype html><html><head><style>html{scroll-padding-top:${padding};scroll-behavior:${behavior || "auto"}}body{margin:0}` +
  `.app{display:block;${wrapper}}.h{position:${header};top:0;height:78px;background:#eee}.c{height:50000px}</style></head>` +
  `<body><div class="app"><header class="h"><a id="a" href="#x">one</a> <a id="b" href="#y">two</a></header><main class="c">content</main></div></body></html>`;
const cases = {
  "wrapper overflow:clip, sticky header, scroll-padding-top 86px": page({ padding: "86px", wrapper: "min-height:100vh;overflow:clip;" }),
  "wrapper overflow:visible, sticky header, scroll-padding-top 86px": page({ padding: "86px", wrapper: "min-height:100vh;" }),
  "wrapper overflow:hidden, sticky header, scroll-padding-top 86px": page({ padding: "86px", wrapper: "min-height:100vh;overflow:hidden;" }),
  "no wrapper overflow, sticky header, no scroll-padding": page({}),
  "no wrapper overflow, fixed header, no scroll-padding": page({ header: "fixed" }),
  "no wrapper overflow, sticky header, no scroll-padding, smooth scrolling": page({ behavior: "smooth" }),
};
for (const [name, html] of Object.entries(cases)) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const pageHandle = await context.newPage();
  await pageHandle.setContent(html);
  await pageHandle.evaluate(() => window.scrollTo(0, 5000));
  await pageHandle.waitForTimeout(800);
  const before = await pageHandle.evaluate(() => Math.round(scrollY));
  await pageHandle.keyboard.press("Tab");
  await pageHandle.waitForTimeout(800);
  const after = await pageHandle.evaluate(() => Math.round(scrollY));
  const active = await pageHandle.evaluate(() => document.activeElement?.id ?? document.activeElement?.tagName);
  console.log(`${name}: Tab -> ${active}; scrollY ${before} -> ${after} (delta ${after - before})`);
  await context.close();
}
await browser.close();
