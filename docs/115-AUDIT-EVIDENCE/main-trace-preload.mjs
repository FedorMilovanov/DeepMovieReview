// Diagnostic preload for the exact main tree (the audit's own files are untouched).
// It only observes:
//  - with TRACE=1 starts a Chromium trace when the audit enters its landscape step
//    and stops it when the audit's final outline wait resolves or at the failure
//    screenshot,
//  - records the scroll state when the audit's final outline wait settles
//    (resolves or rejects).
// TRACE_TAG names the output files: /tmp/main-final-<tag>.json / .state.json
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
const require = createRequire(pathToFileURL("/tmp/wt-main/package.json").href);
const { chromium } = require("playwright-core");
const tag = process.env.TRACE_TAG ?? "run";
const traceOn = process.env.TRACE === "1";
const tracePath = `/tmp/main-final-${tag}.json`;
const statePath = `/tmp/main-final-${tag}.state.json`;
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
            lastTop: last?.getBoundingClientRect().top, current: current?.getAttribute("href") ?? null };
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
