/**
 * R58 / D77 — visual acceptance for the two OPEN owner defects on the reel.
 *
 * OCTANT's assigned scope (owner directive, PR #160 issuecomment-7354894659):
 * audit screenshot coverage and negative controls, find blind spots in test
 * assertions, make no competing product change. This audit measures and judges;
 * it never edits the product. The criteria live in lib/visual-acceptance.mjs.
 *
 * The surface is the integration candidate's CoverReel, which exists on PR #160
 * and not on the audit branch. An absent surface is NOT REVIEWED and fails the
 * run — it is never a pass. The measured head is recorded separately from the
 * instrument head, because they are different commits by design.
 *
 * Usage:
 *   DMR_PREVIEW_CONTENT_ENABLED=true npm run build && npx next start -p 3919
 *   BASE_URL=http://127.0.0.1:3919 VISUAL_MEASURED_REVISION=<sha> \
 *     VISUAL_AUDIT_DIR=<dir> npm run audit:visual
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { chromium, firefox, webkit } from "playwright-core";
import { PNG } from "pngjs";
import {
  EDGE_INK, edgeVerdict, captionVerdict, coverageVerdict, REQUIRED_CELLS, FRAME_PLAN, cellVerdict,
  REEL_STATUS_SELECTOR, firstRasterRowOutside,
} from "./lib/visual-acceptance.mjs";
import { localBuildId, measureRevisionClaim } from "./lib/build-identity.mjs";

const require = createRequire(import.meta.url);
const base = (process.env.BASE_URL ?? "http://127.0.0.1:3919").replace(/\/$/, "");
const engineName = process.env.VISUAL_BROWSER ?? "chromium";
const engines = { chromium, firefox, webkit };
const engine = engines[engineName];
assert.ok(engine, `Unknown visual audit browser ${engineName}`);
const out = process.env.VISUAL_AUDIT_DIR ?? "visual-acceptance-report";
mkdirSync(out, { recursive: true });
const route = process.env.VISUAL_ROUTE ?? "/";
/** A precondition wait, not a budget: the crossfade must have happened to be judged. */
const videoReadyTimeout = 20000;

const report = {
  browser: engineName, baseUrl: base, route, out,
  revision: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  // R81 / W54. Раньше это поле просто переписывало переменную окружения:
  // заявление выдавалось за измерение. Само заявление сохранено как `claimed`,
  // а рядом лежит наблюдение — хеш отданного документа и то, чья сборка на порту.
  measuredRevision: process.env.VISUAL_MEASURED_REVISION ?? null,
  revisionClaim: null,
  playwright: require("playwright-core/package.json").version,
  model: { EDGE_INK, REQUIRED_CELLS, FRAME_PLAN },
  captures: [], captions: [], controls: [], reviews: [], capabilities: [], failures: [], completed: false,
};
const fail = (message) => { report.failures.push(message); console.error(message); };

// R81 / W54. Наблюдение отделяется от заявления (D94). Визуальный аудит нарочно
// мерит сборку кандидата интеграции, поэтому несовпадение с этим деревом — не
// ошибка. Ошибка — заявление, противоречащее наблюдаемому: если порт служит
// ЭТИМ деревом, а названа другая ревизия, это FALSE CLAIM и провал прогона.
report.revisionClaim = await measureRevisionClaim({
  base, route, claimed: report.measuredRevision, expected: localBuildId(),
  headRevision: report.revision,
});
if (report.revisionClaim.verified === false) {
  fail(`measuredRevision is a false claim: ${report.revisionClaim.reason}`);
}
if (report.revisionClaim.document.sha256 === null) {
  fail(`the measured document could not be hashed: ${report.revisionClaim.document.reason}`);
}

/** Page-side facts for the caption contract; no product mutation. */
const captionFacts = (statusSelector) => {
  const rect = (element) => {
    const box = element.getBoundingClientRect();
    return { left: box.left, right: box.right, top: box.top, bottom: box.bottom };
  };
  return {
    cards: [...document.querySelectorAll(".coverReelCard")].map((card) => {
      const status = card.querySelector(statusSelector);
      const cta = card.querySelector(".coverReelCta");
      const link = card.querySelector("a.coverReelLink");
      const box = card.getBoundingClientRect();
      return {
        state: status?.getAttribute("data-state") ?? (link ? "published" : "draft"),
        href: link?.getAttribute("href") ?? null,
        cardLeft: box.left, cardRight: box.right, cardTop: box.top, cardBottom: box.bottom,
        status: status ? { ...rect(status), parent: status.parentElement?.className ?? "", text: status.textContent.trim() } : null,
        cta: cta ? rect(cta) : null,
      };
    }),
  };
};

/** Which layer is actually on screen: the crossfade cannot be judged blind. */
const videoState = () => {
  const card = document.querySelector(".coverReelCard");
  const videos = [...card.querySelectorAll("video.coverReelVideo")];
  return videos.map((video) => ({
    opacity: Number(getComputedStyle(video).opacity),
    readyState: video.readyState,
    currentTime: Number(video.currentTime.toFixed(3)),
    playing: video.hasAttribute("data-playing"),
    paused: video.paused,
    width: video.videoWidth,
  }));
};

/**
 * Controls are planted on their OWN isolated host, never on the product card:
 * the product's bottom contour already carries the artifact at some widths, so a
 * control planted on it would be judged together with the defect it calibrates.
 */
const plantEdgeControl = (kind) => {
  const host = document.createElement("div");
  host.setAttribute("data-visual-control", kind);
  host.style.cssText = "position:fixed;left:40px;top:40px;width:400px;height:14px;background:#050505;z-index:9999;overflow:hidden;";
  const line = document.createElement("span");
  line.style.cssText = "position:absolute;left:0;right:0;bottom:0;height:1px;" +
    (kind === "broken"
      ? "background:repeating-linear-gradient(90deg, rgba(232,203,161,0.95) 0 60px, transparent 60px 78px);"
      : "background:rgba(232,203,161,0.95);");
  host.appendChild(line);
  document.body.appendChild(host);
  const box = host.getBoundingClientRect();
  return { x: box.x, y: box.y, width: box.width, height: box.height };
};

/**
 * Positive control for the caption contract: place the draft status in the
 * caption's right-hand slot (the published card's CTA position), which is what the
 * owner asked for, without inventing a CTA, arrow or link. The caption is already
 * `display:flex; justify-content:space-between; align-items:flex-end`, so appending
 * the status there puts it on the published CTA axis by construction.
 */
const plantCaptionSlot = (statusSelector) => {
  const card = [...document.querySelectorAll(".coverReelCard")].find((entry) => !entry.querySelector("a.coverReelLink"));
  const status = card?.querySelector(statusSelector);
  const caption = card?.querySelector(".coverReelCaption");
  if (!status || !caption) return false;
  status.setAttribute("data-visual-control", "caption");
  status.setAttribute("data-control-home", status.parentElement === caption ? "caption" : "meta");
  caption.appendChild(status);
  return true;
};

const removeControls = () => {
  for (const node of document.querySelectorAll('[data-visual-control="caption"]')) {
    const card = node.closest(".coverReelCard");
    const home = node.getAttribute("data-control-home");
    const parent = home === "caption" ? card?.querySelector(".coverReelCaption") : card?.querySelector(".coverReelMeta");
    if (parent) parent.appendChild(node);
    node.removeAttribute("data-visual-control");
    node.removeAttribute("data-control-home");
  }
  for (const node of document.querySelectorAll('[data-visual-control="broken"], [data-visual-control="continuous"]')) node.remove();
  return true;
};

const browser = await engine.launch({
  ...(engineName === "chromium" && process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {}),
  ...(engineName === "chromium" ? { args: ["--no-sandbox", "--disable-dev-shm-usage"] } : {}),
});
try {
  for (const width of REQUIRED_CELLS.widths) {
    for (const deviceScaleFactor of REQUIRED_CELLS.deviceScaleFactors) {
      const context = await browser.newContext({
        viewport: { width, height: 900 }, deviceScaleFactor, locale: "ru-RU", reducedMotion: "no-preference",
      });
      const page = await context.newPage();
      const id = `${engineName}-${width}-dpr${deviceScaleFactor}`;
      try {
        const response = await page.goto(base + route, { waitUntil: "load", timeout: 60000 });
        assert.ok(response?.ok(), `${route}: HTTP ${response?.status()}`);
        if (await page.locator(".coverReelCard").count() === 0) {
          for (const state of REQUIRED_CELLS.states) {
            report.captures.push({ width, deviceScaleFactor, state, verdict: "NOT REVIEWED", reasons: ["the reel surface is absent on this build"] });
          }
          fail(`${id}: the CoverReel surface is absent — NOT REVIEWED, never a pass`);
          await context.close();
          continue;
        }
        const card = page.locator(".coverReelCard").first();
        // The draft is the card without a link, not the card with a data-state:
        // the integrated DOM states the draft in the right slot without that attribute.
        const draftCard = page.locator(".coverReelCard").filter({ hasNot: page.locator("a.coverReelLink") }).first();

        const contourShot = async (name) => {
          // R61 / D86b: the LINK, not the list item. On hover the link lifts 4px by
          // transform while the li keeps its layout box, so pinning the row to the
          // li measured 4px below the real edge and missed the leak on every hover
          // frame. Measured: the li-based crop reported 0 saturated hover pixels
          // while the link-based crop reported 487 on the same head and state.
          const box = await card.locator(".coverReelLink").boundingBox();
          // R61 / D86: the crop top is an integer CSS row so the first raster row
          // OUTSIDE the card can be pinned exactly; the artifact is one raster row
          // thick and a warmest-row search inside the card cannot see it.
          const clipTop = Math.max(0, Math.floor(box.y + box.height) - 10);
          const clip = {
            x: Math.max(0, box.x - 4),
            y: clipTop,
            width: Math.min(width - Math.max(0, box.x - 4), box.width + 8),
            height: 14,
          };
          const firstOutsideRow = firstRasterRowOutside(box.y + box.height, clipTop, deviceScaleFactor);
          const file = `${out}/${id}-${name}.png`;
          const bytes = await page.screenshot({ path: file, clip });
          return { file, image: PNG.sync.read(bytes), box, firstOutsideRow, video: await page.evaluate(videoState) };
        };

        // Scroll the reel into view: this is what starts the poster→video crossfade.
        await card.scrollIntoViewIfNeeded();
        const framesByState = {};
        const sample = async (state) => {
          let previous = 0;
          const frames = [];
          for (const at of FRAME_PLAN[state]) {
            await page.waitForTimeout(at - previous);
            previous = at;
            frames.push({ at, ...(await contourShot(`${state}-f${at}`)) });
          }
          framesByState[state] = frames;
        };

        // 1. The crossfade itself, sampled while it runs.
        await sample("crossfade");

        // 2. Wait for the loop to be fully on screen before judging hover, so the
        //    hover measurement is not a race against video decode.
        let videoReady = true;
        try {
          await page.waitForFunction(() => {
            const videos = [...document.querySelectorAll(".coverReelCard video.coverReelVideo")];
            return videos.some((video) => Number(getComputedStyle(video).opacity) > 0.9 && video.readyState >= 3);
          }, undefined, { timeout: videoReadyTimeout });
        } catch {
          videoReady = false;
          report.capabilities.push({ width, deviceScaleFactor, capability: "reel-video-crossfade", state: "UNAVAILABLE", detail: `no loop reached opacity>0.9 and readyState>=3 within ${videoReadyTimeout}ms` });
          fail(`${id}: the reel loop never became ready — hover is judged on the poster only, recorded as a capability limit`);
        }

        // 3. Rest, hover, leave — each sampled before, during and after.
        await page.mouse.move(2, 2);
        await sample("normal");
        // Composition review is DPR-independent; the contour measurement is not.
        // Taken with the reel in view and the pointer away, so the whole scene is
        // visible rather than the hero above it.
        if (deviceScaleFactor === 1) {
          const file = `${out}/${id}-viewport.png`;
          await page.screenshot({ path: file, fullPage: false });
          report.reviews.push({ width, deviceScaleFactor, kind: "viewport-reel-rest", file });
        }
        await card.hover();
        await sample("hover");
        await page.mouse.move(2, 2);
        await sample("leave");

        for (const state of REQUIRED_CELLS.states) {
          const frames = framesByState[state];
          const judged = cellVerdict(frames);
          const entry = {
            route, width, deviceScaleFactor, state, engine: engineName, videoReady,
            verdict: judged.verdict, reasons: judged.reasons, worst: judged.worst,
            failedFrames: judged.failedFrames, unmeasuredFrames: judged.unmeasuredFrames,
            persistent: judged.persistent,
            frames: judged.frames.map((frame, index) => ({ ...frame, video: frames[index].video })),
            files: frames.map((frame) => frame.file),
            cardBottom: frames[frames.length - 1].box.y + frames[frames.length - 1].box.height,
          };
          report.captures.push(entry);
          if (judged.verdict !== "PASS") {
            fail(`${id} ${state}: ${judged.failedFrames}/${frames.length} frames fail, persistent=${judged.persistent} — ${judged.reasons.slice(0, 2).join("; ")}`);
          }
          console.log(`${judged.verdict} ${id} ${state}: ${frames.length} frames, ${judged.failedFrames} fail, persistent=${judged.persistent}, ` +
            `worst f${judged.worst?.at} bright=${judged.worst?.row.bright.ink} runs=${judged.worst?.row.bright.runs} hole=${judged.worst?.row.bright.maxGap}`);
        }

        // The owner's second defect needs the DRAFT card as a visual witness.
        await page.mouse.move(2, 2); await page.waitForTimeout(600);
        const draftFile = `${out}/${id}-draft-card.png`;
        await draftCard.screenshot({ path: draftFile });
        report.reviews.push({ width, deviceScaleFactor, kind: "draft-card", file: draftFile });
        const hoverFile = `${out}/${id}-hover-card.png`;
        await card.hover(); await page.waitForTimeout(1200);
        await card.screenshot({ path: hoverFile });
        report.reviews.push({ width, deviceScaleFactor, kind: "hover-card", file: hoverFile });
        await page.mouse.move(2, 2); await page.waitForTimeout(700);

        const facts = await page.evaluate(captionFacts, REEL_STATUS_SELECTOR);
        const caption = captionVerdict(facts);
        report.captions.push({ width, deviceScaleFactor, ...caption, facts });
        if (!caption.pass) fail(`${id}: caption placement — ${caption.failures.join("; ")}`);

        // Negative controls on an isolated host: a broken bright hairline must be
        // caught at every DPR, and a continuous ring — the affordance — must pass.
        for (const kind of ["broken", "continuous"]) {
          const hostBox = await page.evaluate(plantEdgeControl, kind);
          await page.waitForTimeout(200);
          const file = `${out}/${id}-control-${kind}.png`;
          const bytes = await page.screenshot({ path: file, clip: hostBox });
          const verdict = edgeVerdict(PNG.sync.read(bytes));
          const expected = kind === "broken";
          report.controls.push({ width, deviceScaleFactor, kind, file, detected: !verdict.pass, expected, reasons: verdict.reasons, row: verdict.row });
          if (!verdict.pass !== expected) {
            fail(`${id}: the planted ${kind} control was ${verdict.pass ? "accepted" : "rejected"} (expected ${expected ? "reject" : "accept"}): ${verdict.reasons.join(", ")}`);
          }
          await page.evaluate(removeControls);
        }

        const moved = await page.evaluate(plantCaptionSlot, REEL_STATUS_SELECTOR);
        if (moved) {
          await page.waitForTimeout(250);
          const movedFacts = await page.evaluate(captionFacts, REEL_STATUS_SELECTOR);
          const movedVerdict = captionVerdict(movedFacts);
          const movedFile = `${out}/${id}-control-caption-card.png`;
          await draftCard.screenshot({ path: movedFile });
          report.reviews.push({ width, deviceScaleFactor, kind: "caption-control-card", file: movedFile });
          report.controls.push({ width, deviceScaleFactor, kind: "caption", detected: !movedVerdict.pass, expected: false, failures: movedVerdict.failures, file: movedFile });
          if (!movedVerdict.pass) fail(`${id}: a correctly placed draft status was rejected: ${movedVerdict.failures.join("; ")}`);
          await page.evaluate(removeControls);
        }
      } catch (error) {
        fail(`${id}: ${String(error?.message ?? error)}`);
      }
      await context.close();
    }
  }
  report.completed = true;
} finally {
  await browser.close();
}

report.coverage = coverageVerdict(report.captures);
if (!report.coverage.pass) {
  fail(`coverage: ${report.coverage.missing.length} missing, ${report.coverage.unreviewed.length} unreviewed, ${report.coverage.failed.length} failed cells of ${report.coverage.required}`);
}
report.totals = {
  cells: report.captures.length,
  reviewed: report.captures.filter((entry) => entry.verdict !== "NOT REVIEWED").length,
  failedCells: report.captures.filter((entry) => entry.verdict === "FAIL").length,
  persistentFailures: report.captures.filter((entry) => entry.verdict === "FAIL" && entry.persistent === true).length,
  frames: report.captures.reduce((total, entry) => total + (entry.frames?.length ?? 0), 0),
  captionFailures: report.captions.filter((entry) => !entry.pass).length,
  controls: report.controls.length,
  controlsMismatched: report.controls.filter((entry) => entry.detected !== entry.expected).length,
  reviews: report.reviews.length,
  capabilitiesUnavailable: report.capabilities.length,
  failures: report.failures.length,
};
report.artifacts = readdirSync(out).filter((name) => name.endsWith(".png")).sort().map((name) => {
  const bytes = readFileSync(`${out}/${name}`);
  return { file: name, bytes: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex") };
});
report.totals.artifacts = report.artifacts.length;
report.totals.artifactBytes = report.artifacts.reduce((total, entry) => total + entry.bytes, 0);
writeFileSync(`${out}/manifest.json`, `${JSON.stringify(report, null, 2)}\n`);
console.log(`\n${report.totals.cells} cells (${report.totals.reviewed} reviewed), ${report.totals.frames} frames: ` +
  `${report.totals.failedCells} FAIL (${report.totals.persistentFailures} persistent), ${report.totals.captionFailures} caption failures, ` +
  `${report.totals.controls} controls (${report.totals.controlsMismatched} mismatched), ${report.totals.failures} failures.`);
console.log(`Evidence: ${out}/manifest.json`);
process.exit(report.completed && report.failures.length === 0 ? 0 : 1);
