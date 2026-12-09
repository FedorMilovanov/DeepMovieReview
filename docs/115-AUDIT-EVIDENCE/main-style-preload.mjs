// Diagnostic preload for the exact main tree. The audit script and the product
// are untouched. In every page of every context the preload injects
//   html { scroll-behavior: auto !important; }
// so the product's `html { scroll-behavior: smooth }` (src/styles/shell/base.css)
// no longer animates programmatic scrolls. Nothing else is changed: the 34 px
// section reveal, scroll-margin and scroll-padding stay as the product ships them.
// It also observes, exactly as main-trace-preload.mjs does:
//  - with TRACE=1 a Chromium trace from the landscape step to the audit's final
//    outline wait (or to the failure screenshot),
//  - the scroll state when that wait settles,
//  - the computed scroll-behavior of every page right after its navigation.
// STYLING=0 leaves the style out (control). TRACE_TAG names the output files:
// /tmp/main-style-<tag>.json / .state.json / .seen.json
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
const require = createRequire(pathToFileURL("/tmp/wt-main/package.json").href);
const { chromium } = require("playwright-core");
const tag = process.env.TRACE_TAG ?? "run";
const traceOn = process.env.TRACE === "1";
const styling = process.env.STYLING !== "0";
const tracePath = `/tmp/main-style-${tag}.json`;
const statePath = `/tmp/main-style-${tag}.state.json`;
const seenPath = `/tmp/main-style-${tag}.seen.json`;
const seen = [];
process.on("exit", () => {
  try {
    writeFileSync(seenPath, JSON.stringify({ styling, pages: seen }));
  } catch (error) {
    console.error(`[style-preload] could not write ${seenPath}: ${error.message}`);
  }
});
const originalLaunch = chromium.launch.bind(chromium);
chromium.launch = async (...args) => {
  const browser = await originalLaunch(...args);
  const originalNewContext = browser.newContext.bind(browser);
  browser.newContext = async (...contextArgs) => {
    const context = await originalNewContext(...contextArgs);
    const originalNewPage = context.newPage.bind(context);
    context.newPage = async (...pageArgs) => {
      const page = await originalNewPage(...pageArgs);
      const viewport = contextArgs[0]?.viewport;
      if (styling) {
        await page.addInitScript(() => {
          const install = () => {
            if (!document.head) return false;
            const style = document.createElement("style");
            style.setAttribute("data-vector-scroll-behavior", "auto");
            style.textContent = "html { scroll-behavior: auto !important; }";
            document.head.appendChild(style);
            return true;
          };
          if (install()) return;
          const observer = new MutationObserver(() => {
            if (install()) observer.disconnect();
          });
          observer.observe(document, { childList: true, subtree: true });
        });
      }
      const originalGoto = page.goto.bind(page);
      page.goto = async (...gotoArgs) => {
        const response = await originalGoto(...gotoArgs);
        const applied = await page.evaluate(() => ({
          computed: getComputedStyle(document.documentElement).scrollBehavior,
          injected: Boolean(document.querySelector('style[data-vector-scroll-behavior="auto"]')),
          inline: document.documentElement.style.scrollBehavior || null,
          reducedMotion: document.documentElement.getAttribute("data-reduced-motion"),
        }));
        const entry = { url: page.url(), viewport: `${viewport?.width}x${viewport?.height}`, ...applied };
        seen.push(entry);
        console.log(`[style-preload] ${JSON.stringify(entry)}`);
        return response;
      };
      if (viewport?.width !== 1440) return page;
      let tracing = false;
      let stateWritten = false;
      const capture = async () => {
        if (stateWritten) return;
        stateWritten = true;
        const state = await page.evaluate(() => {
          const sections = [...document.querySelectorAll(".articleSection")];
          const last = sections[sections.length - 1];
          const current = document.querySelector('.readingOutlinePanel a[aria-current="location"]');
          return { scrollY, max: document.documentElement.scrollHeight - innerHeight, lastId: last?.id,
            lastTop: last?.getBoundingClientRect().top, current: current?.getAttribute("href") ?? null,
            scrollBehavior: getComputedStyle(document.documentElement).scrollBehavior };
        });
        writeFileSync(statePath, JSON.stringify(state));
        console.log(`[preload] final state ${JSON.stringify(state)}`);
      };
      const stop = async () => {
        if (!tracing) return;
        tracing = false;
        writeFileSync(tracePath, await browser.stopTracing());
        console.log(`[preload] trace saved ${tracePath}`);
      };
      const originalSetViewportSize = page.setViewportSize.bind(page);
      page.setViewportSize = async size => {
        if (traceOn && !tracing && size?.width === 900 && size?.height === 320) {
          tracing = true;
          await browser.startTracing(page, { categories: ["blink", "cc", "devtools.timeline"] });
          console.log("[preload] tracing started");
        }
        return originalSetViewportSize(size);
      };
      const originalWaitForFunction = page.waitForFunction.bind(page);
      page.waitForFunction = async (...waitArgs) => {
        const source = typeof waitArgs[0] === "function" ? waitArgs[0].toString() : String(waitArgs[0]);
        const result = originalWaitForFunction(...waitArgs);
        if (!source.includes("a:last-child")) return result;
        return result.then(async handle => {
          await stop();
          await capture();
          return handle;
        }, async error => {
          await capture();
          throw error;
        });
      };
      const originalScreenshot = page.screenshot.bind(page);
      page.screenshot = async options => {
        if (tracing && String(options?.path ?? "").endsWith("-failure.png")) await stop();
        return originalScreenshot(options);
      };
      return page;
    };
    return context;
  };
  return browser;
};
