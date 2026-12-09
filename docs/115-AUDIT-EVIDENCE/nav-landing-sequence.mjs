// What does a sequence of scrollIntoView(true) calls do under html { scroll-behavior: smooth }?
// The article page at 1280x800, ?spoilers=full. Fresh page per experiment, 3.5 s wait.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const require = createRequire(pathToFileURL("/tmp/wt-main/package.json").href);
const { chromium } = require("playwright-core");
const base = (process.argv[2] ?? "http://127.0.0.1:3215").replace(/\/$/, "");
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
const experiments = [
  { id: "E1", start: 0, behavior: "smooth", calls: ["appendix", "article"] },
  { id: "E2", start: 0, behavior: "smooth", calls: ["appendix"] },
  { id: "E3", start: 0, behavior: "smooth", calls: ["article"] },
  { id: "E4", start: 0, behavior: "smooth", calls: ["article", "appendix"] },
  { id: "E5", start: 0, behavior: "auto", calls: ["appendix", "article"] },
  { id: "E6", start: 300, behavior: "smooth", calls: ["appendix", "article"] },
  { id: "E7", start: 0, behavior: "smooth", calls: ["appendix", "article"], gap: 60 },
  { id: "E8", start: 0, behavior: "smooth", calls: ["appendix", "article", "ldjson", "handover"] },
  { id: "E9", start: 0, behavior: "auto", calls: ["appendix", "article", "ldjson", "handover"] },
];
for (const experiment of experiments) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  await page.goto(`${base}/films/the-truman-show?spoilers=full`, { waitUntil: "networkidle" });
  const result = await page.evaluate(async ({ start, behavior, calls, gap }) => {
    const root = document.documentElement;
    root.style.scrollBehavior = behavior;
    window.scrollTo({ top: start, behavior: "instant" });
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const before = Math.round(window.scrollY);
    const pick = name => name === "appendix" ? document.getElementById("film-evidence-appendix")
      : name === "article" ? document.querySelector("article.articleShell")
      : name === "ldjson" ? document.querySelector('script[type="application/ld+json"]')
      : document.getElementById("reading-outline-handover");
    const run = name => { const el = pick(name); if (!el) return "missing"; el.scrollIntoView(true); return Math.round(window.scrollY); };
    const after = [];
    for (let index = 0; index < calls.length; index += 1) {
      if (gap && index) await new Promise(resolve => setTimeout(resolve, gap));
      after.push(run(calls[index]));
    }
    const samples = [];
    const started = performance.now();
    while (performance.now() - started < 3500) {
      samples.push(Math.round(window.scrollY));
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    return { before, afterEach: after, samples, final: Math.round(window.scrollY), max: Math.round(root.scrollHeight - innerHeight) };
  }, experiment);
  console.log(`${experiment.id} start=${experiment.start} ${experiment.behavior} [${experiment.calls.join(",")}]${experiment.gap ? " gap " + experiment.gap + "ms" : ""}: before ${result.before}, after each call ${result.afterEach.join("/")}, samples ${result.samples.join(" ")}, final ${result.final} of ${result.max}`);
  await context.close();
}
await browser.close();
