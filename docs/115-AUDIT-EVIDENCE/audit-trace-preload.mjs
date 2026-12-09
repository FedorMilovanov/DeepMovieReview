// One-off diagnostic preload: traces the real accessibility-audit.mjs from its
// landscape block to its failure screenshot. The audit's own files are untouched.
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
const require = createRequire(pathToFileURL("/tmp/wt-1cac/package.json").href);
const { chromium } = require("playwright-core");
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
      if (viewport?.width === 1440) {
        let tracing = false;
        const originalSetViewportSize = page.setViewportSize.bind(page);
        page.setViewportSize = async size => {
          if (!tracing && size?.width === 900 && size?.height === 320) {
            tracing = true;
            await browser.startTracing(page, { categories: ["blink", "cc", "devtools.timeline"] });
            console.log("[preload] tracing started");
          }
          return originalSetViewportSize(size);
        };
        const originalScreenshot = page.screenshot.bind(page);
        page.screenshot = async options => {
          if (tracing && String(options?.path ?? "").endsWith("-failure.png")) {
            tracing = false;
            writeFileSync("/tmp/audit-real-trace.json", await browser.stopTracing());
            console.log("[preload] tracing saved");
          }
          return originalScreenshot(options);
        };
      }
      return page;
    };
    return context;
  };
  return browser;
};
