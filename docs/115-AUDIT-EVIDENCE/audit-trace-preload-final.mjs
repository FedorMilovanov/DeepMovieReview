// Diagnostic preload (the audit's own files are untouched). It only observes:
//  - starts a Chromium trace when the audit enters its landscape step,
//  - stops it when the audit's final outline wait resolves (or at the failure
//    screenshot) and records the scroll state at that moment.
// TRACE_TAG names the output files: /tmp/audit-final-<tag>.json / .state.json
// (The first version, audit-trace-preload.mjs, stops only at the failure screenshot.)
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
const require = createRequire(pathToFileURL("/tmp/wt-1cac/package.json").href);
const { chromium } = require("playwright-core");
const tag = process.env.TRACE_TAG ?? "run";
const tracePath = `/tmp/audit-final-${tag}.json`;
const statePath = `/tmp/audit-final-${tag}.state.json`;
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
      const stop = async () => {
        tracing = false;
        writeFileSync(tracePath, await browser.stopTracing());
        console.log(`[preload] trace saved ${tracePath}`);
      };
      const originalSetViewportSize = page.setViewportSize.bind(page);
      page.setViewportSize = async size => {
        if (!tracing && size?.width === 900 && size?.height === 320) {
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
        if (!tracing || !source.includes("a:last-child")) return result;
        return result.then(async handle => {
          await stop();
          const state = await page.evaluate(() => {
            const sections = [...document.querySelectorAll(".articleSection")];
            const last = sections[sections.length - 1];
            const current = document.querySelector('.readingOutlinePanel a[aria-current="location"]');
            return { scrollY, max: document.documentElement.scrollHeight - innerHeight, lastId: last?.id,
              lastTop: last?.getBoundingClientRect().top, current: current?.getAttribute("href") ?? null };
          });
          writeFileSync(statePath, JSON.stringify(state));
          console.log(`[preload] final state ${JSON.stringify(state)}`);
          return handle;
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
