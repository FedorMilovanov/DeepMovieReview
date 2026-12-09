// Probe: the audit's final outline step is written for ?spoilers=full
// (accessibility-audit.mjs:277 runs the block only there). The step scrolls the
// last .articleSection into view and waits for the last <a> of the contents
// panel to carry aria-current="location" (:340-341). This probe runs that step
// on every spoiler level and records what the last section and the last panel
// link are. It then samples the contents trigger's box for ten frames after the
// two-change copy's instant scroll (:334) to see whether the trigger's position
// depends on the 34 px section reveal.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const require = createRequire(pathToFileURL("/tmp/wt-main/package.json").href);
const { chromium } = require("playwright-core");
const base = "http://127.0.0.1:3215";
const levels = ["", "minor", "major", "ending", "full"];
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
for (const level of levels) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "ru-RU" });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  await page.goto(`${base}/films/the-truman-show${level ? `?spoilers=${level}` : ""}`);
  await page.waitForLoadState("networkidle");
  const name = level || "none";
  if (await page.locator(".readingOutlineTrigger").count() === 0) {
    console.log(`[final-step] ${JSON.stringify({ level: name, trigger: false })}`);
    await context.close();
    continue;
  }
  const outline = page.getByRole("button", { name: /^Разделы \d{2,} — оглавление статьи$/ });
  await outline.focus();
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.querySelector('.readingOutlineTrigger')?.getAttribute('aria-expanded') === 'true');
  const before = await page.evaluate(() => {
    const links = [...document.querySelectorAll(".readingOutlinePanel a")];
    const sections = [...document.querySelectorAll(".articleSection")];
    const hrefs = new Set(links.map(link => link.getAttribute("href")));
    return {
      sections: sections.length,
      inPanel: sections.filter(section => hrefs.has(`#${section.id}`)).length,
      outOfPanel: sections.filter(section => !hrefs.has(`#${section.id}`)).map(section => section.id),
      lastSection: sections.at(-1)?.id ?? null,
      panelLinks: links.length,
      lastLinkHref: links.at(-1)?.getAttribute("href") ?? null,
      lastLinkText: links.at(-1)?.textContent?.trim().replace(/\s+/g, " ") ?? null,
    };
  });
  await page.locator(".articleSection").last().evaluate(el => el.scrollIntoView({ block: "start", behavior: "instant" }));
  let resolves = false;
  try {
    await page.waitForFunction(() => document.querySelector('.readingOutlinePanel a:last-child')?.getAttribute('aria-current') === 'location', null, { timeout: 3000 });
    resolves = true;
  } catch {
    resolves = false;
  }
  const after = await page.evaluate(() => {
    const last = [...document.querySelectorAll(".articleSection")].at(-1);
    const current = document.querySelector('.readingOutlinePanel a[aria-current="location"]');
    const lastLink = document.querySelector(".readingOutlinePanel a:last-child");
    return {
      scrollY,
      max: document.documentElement.scrollHeight - innerHeight,
      lastTop: last?.getBoundingClientRect().top ?? null,
      current: current?.getAttribute("href") ?? null,
      lastLinkCurrent: lastLink?.getAttribute("aria-current") ?? null,
    };
  });
  console.log(`[final-step] ${JSON.stringify({ level: name, trigger: true, ...before, resolves, ...after })}`);
  await context.close();
}
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "ru-RU" });
  const page = await context.newPage();
  await page.goto(`${base}/films/the-truman-show?spoilers=full`);
  await page.waitForLoadState("networkidle");
  // The audit reaches :334 with the contents panel opened and closed again
  // (the landscape block) and the trigger visible; at the top of the page the
  // trigger is not rendered at all.
  await page.locator(".articleSection").first().evaluate(el => el.scrollIntoView({ block: "start", behavior: "instant" }));
  await page.locator(".readingOutlineTrigger").waitFor({ state: "visible" });
  const outline = page.getByRole("button", { name: /^Разделы \d{2,} — оглавление статьи$/ });
  await outline.focus();
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.querySelector('.readingOutlineTrigger')?.getAttribute('aria-expanded') === 'true');
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => document.querySelector('.readingOutlineTrigger')?.getAttribute('aria-expanded') === 'false');
  if (process.env.TRACE === "1") {
    await browser.startTracing(page, { categories: ["blink", "cc", "devtools.timeline"] });
  }
  const frames = await page.evaluate(async () => {
    const summary = document.querySelector("#article-verdict .articleQualifications summary");
    const trigger = document.querySelector(".readingOutlineTrigger");
    const lastSection = [...document.querySelectorAll(".articleSection")].at(-1);
    const chain = [];
    for (let node = trigger; node && node !== document.body; node = node.parentElement) {
      chain.push(`${node.tagName.toLowerCase()}${node.id ? `#${node.id}` : ""}${node.className ? `.${String(node.className).trim().split(/\s+/).join(".")}` : ""} [${getComputedStyle(node).position}]`);
    }
    const rect = el => {
      const r = el.getBoundingClientRect();
      return { top: r.top, left: r.left, bottom: r.bottom, right: r.right };
    };
    const samples = [];
    const sample = label => samples.push({ label, scrollY, trigger: rect(trigger), section: rect(lastSection), summary: rect(summary) });
    sample("before");
    summary.scrollIntoView({ block: "center", behavior: "instant" });
    summary.focus({ preventScroll: true });
    sample("after-scroll");
    for (let index = 1; index <= 10; index++) {
      await new Promise(resolve => requestAnimationFrame(resolve));
      sample(`frame-${index}`);
    }
    return { samples, chain };
  });
  if (process.env.TRACE === "1") {
    // The probe's own locator.focus() on the sticky trigger (the audit's :306
    // step without the fix) starts a smooth focus scroll; the instant scroll
    // above lands while it is still running.
    const { writeFileSync } = await import("node:fs");
    writeFileSync("/tmp/main-final-step-levels.trace.json", await browser.stopTracing());
  }
  const range = key => {
    const values = samples.map(frame => frame[key].top);
    return { min: Math.min(...values), max: Math.max(...values), moved: Math.max(...values) - Math.min(...values) };
  };
  const samples = frames.samples;
  const offsets = [...new Set(samples.map(sample => sample.scrollY))];
  console.log(`[trigger-box] ${JSON.stringify({ samples: samples.length, chain: frames.chain, scrollY: offsets, triggerTop: range("trigger"), sectionTop: range("section"), summaryTop: range("summary"),
    first: samples[0], afterScroll: samples[1], frame1: samples[2], frame10: samples.at(-1) })}`);
  await context.close();
}
await browser.close();
