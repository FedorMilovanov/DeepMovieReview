/** The article's plain contents list belongs to the reader whose scripts are
 * absent or blocked. For a scripting reader the hydrated header control replaces
 * it, and this audit checks that the replacement happens before the first paint
 * instead of over the reader: the list is never painted at all, the protected
 * readers still get it, and a blocked bundle gives it back.
 *
 * Three reader classes, two widths — one failure mode per class, not a claim
 * about every way a script can fail. Run against a production server. */
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";

// BASE_URL wins, then argv, then the old default. These scripts used to ignore
// BASE_URL entirely and navigate to a port nothing was serving, which turned
// every check into an error page that "passed" more often than it failed.
const base = (process.env.BASE_URL ?? process.argv[2] ?? "http://127.0.0.1:3219").replace(/\/$/, "");
const out = process.env.READING_OUTLINE_HANDOVER_DIR ?? "browser-audit/reading-outline-handover";
mkdirSync(out, { recursive: true });
const LIST = 'nav[aria-label="Разделы статьи без JavaScript"]';
const results = [];
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: ["--no-sandbox"],
});

function sampler() {
  window.__handover = { frames: 0, painted: 0, maxPainted: 0, paintedWithControl: 0, marker: null };
  const tick = () => {
    const state = window.__handover;
    const list = document.querySelector('nav[aria-label="Разделы статьи без JavaScript"]');
    const control = document.querySelector("#reading-outline-slot .readingOutlineTrigger");
    state.frames += 1;
    state.marker = document.documentElement.getAttribute("data-scripting-reader");
    if (list) {
      const box = list.getBoundingClientRect();
      const visible = getComputedStyle(list).display !== "none" && box.height > 0;
      if (visible) {
        state.painted += 1;
        state.maxPainted = Math.max(state.maxPainted, Math.round(box.height));
        if (control) state.paintedWithControl += 1;
      }
    }
    if (state.frames < 240) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

try {
  for (const [width, height] of [[390, 844], [768, 1024]]) {
    for (const mode of ["hydrated", "scripts-blocked", "no-js"]) {
      const context = await browser.newContext({
        viewport: { width, height },
        javaScriptEnabled: mode !== "no-js",
        reducedMotion: "reduce",
      });
      let blocked = 0;
      if (mode === "scripts-blocked") {
        await context.route("**/*", (route) => {
          if (route.request().resourceType() === "script") {
            blocked += 1;
            return route.abort();
          }
          return route.continue();
        });
      }
      try {
        const page = await context.newPage();
        if (mode !== "no-js") await page.addInitScript(sampler);
        const response = await page.goto(`${base}/films/the-truman-show#truman-article-bonds`, { waitUntil: "load" });
        assert.equal(response.status(), 200);
        const raw = await response.text();
        assert.doesNotMatch(raw, /data-scripting-reader="/, "the server never marks a reader it has not met");

        // The class under test: scripts really execute. The list must never have
        // been painted, and the header control must be the one that arrived.
        if (mode === "hydrated") {
          await page.locator("#reading-outline-slot .readingOutlineTrigger").waitFor();
          const state = await page.evaluate(() => window.__handover);
          assert.ok(state.frames > 0, "the sampler must have observed the first frames");
          assert.equal(state.painted, 0, `the no-JS list was painted for a scripting reader: ${JSON.stringify(state)}`);
          assert.equal(state.marker, "1", "the executing script marks the reader");
          const visible = await page.locator(LIST).evaluate((node) => getComputedStyle(node).display).catch(() => null);
          assert.notEqual(visible, "grid", "hydration removes the list rather than leaving it hidden");
          // The name-exact selector must not reach the header panel, which shares
          // the .articleOutline class: an opened panel is the reader's contents.
          await page.locator("#reading-outline-slot .readingOutlineTrigger").click();
          const panel = await page.locator("#reading-outline-panel").evaluate((node) => ({
            height: Math.round(node.getBoundingClientRect().height),
            links: node.querySelectorAll("a[href^='#']").length,
            open: !node.hasAttribute("hidden"),
          }));
          assert.ok(panel.open && panel.height > 0, `the opened contents panel stays visible: ${JSON.stringify(panel)}`);
          assert.ok(panel.links >= 1, `the opened panel keeps its chapters: ${JSON.stringify(panel)}`);
        }

        // Enabled but blocked: the list comes back, unassisted and with its links.
        if (mode === "scripts-blocked") {
          assert.ok(blocked > 0, "script blocking was not exercised");
          const list = page.locator(LIST);
          await list.first().waitFor({ state: "attached" });
          // The withdrawal follows the failed script element; wait for it instead
          // of reading an instant in the middle of the failure.
          const withdrawn = await page
            .waitForFunction(() => document.documentElement.getAttribute("data-scripting-reader") === null, null, { timeout: 8000 })
            .then(() => true)
            .catch(() => false);
          // Read the live attribute: the sampler's own frames stop early on a
          // busy machine, so its snapshot is not evidence about the DOM.
          const marker = await page.evaluate(() => document.documentElement.getAttribute("data-scripting-reader"));
          assert.ok(withdrawn && marker === null, `a failed script withdraws the marker: ${JSON.stringify({ withdrawn, marker })}`);
          const geometry = await list.first().evaluate((node) => ({
            display: getComputedStyle(node).display,
            height: Math.round(node.getBoundingClientRect().height),
            links: node.querySelectorAll("a[href^='#']").length,
          }));
          assert.deepEqual(
            { display: geometry.display, painted: geometry.height > 0, links: geometry.links >= 1 },
            { display: "grid", painted: true, links: true },
            `a blocked reader keeps the plain list: ${JSON.stringify(geometry)}`,
          );
        }

        // /making carries its own list under a different name. A selector that
        // reaches for a shared class erases it; the exact accessible name does not.
        if (mode === "hydrated") {
          const making = await page.goto(`${base}/films/the-truman-show/making`, { waitUntil: "load" });
          assert.equal(making.status(), 200);
          const toc = await page.locator('nav[aria-label="Разделы материала"]').evaluate((node) => ({
            display: getComputedStyle(node).display,
            height: Math.round(node.getBoundingClientRect().height),
            links: node.querySelectorAll("a[href^='#']").length,
          }));
          assert.ok(toc.height > 0, `the production contents list stays on a scripting reader: ${JSON.stringify(toc)}`);
          assert.ok(toc.links >= 3, `the production list keeps its chapters: ${JSON.stringify(toc)}`);
          results.push({ mode: "production-contents", width, height });
        }

        // Scripts switched off: the marker cannot exist, so the rule cannot match.
        if (mode === "no-js") {
          const cdp = await context.newCDPSession(page);
          await cdp.send("DOM.enable");
          await cdp.send("CSS.enable");
          const { root } = await cdp.send("DOM.getDocument", { depth: -1 });
          const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector: LIST });
          assert.ok(nodeId > 0, "the server list is in the document without scripts");
          const { computedStyle } = await cdp.send("CSS.getComputedStyleForNode", { nodeId });
          const display = computedStyle.find((entry) => entry.name === "display")?.value;
          const box = await cdp.send("DOM.getBoxModel", { nodeId });
          const height = Math.round(box.model.height);
          assert.equal(display, "grid", "a reader without scripts sees the list");
          assert.ok(height > 0, `the list occupies the flow: ${height}`);
        }

        results.push({ mode, width, height });
        writeFileSync(`${out}/report.json`, JSON.stringify({ base, results }, null, 2));
      } finally {
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
}
console.log(`Reading outline handover: ${results.length} reader-class/viewport journeys passed.`);
