// Does the audit's focus()-driven CSS smooth scroll race its final instant
// scrollIntoView on the FULL film page?
//   baseline  – the audit sequence as committed
//   settle    – wait until the document stops scrolling before the final jump
//   no-smooth – html { scroll-behavior: auto } injected right after load
import { chromium } from "playwright-core";
const base = process.env.BASE_URL ?? "http://127.0.0.1:3212";
const variant = process.argv[2] ?? "baseline";
const runs = Number(process.argv[3] ?? 30);
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
let failures = 0;
const samples = [];
for (let run = 1; run <= runs; run++) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "ru-RU" });
  const page = await context.newPage();
  await page.goto(`${base}/films/the-truman-show?spoilers=full`);
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => !document.querySelector('#truman-comparison input[type="radio"]')?.disabled);
  if (variant === "no-smooth") await page.addStyleTag({ content: "html { scroll-behavior: auto !important; }" });
  const sectionCount = await page.locator(".articleSection").count();
  const outline = page.getByRole("button", { name: /^Разделы \d{2,} — оглавление статьи$/ });
  for (const index of [sectionCount - 1, 0]) {
    const section = page.locator(".articleSection").nth(index);
    const id = await section.getAttribute("id");
    await section.evaluate(el => el.scrollIntoView({ block: "start", behavior: "instant" }));
    await page.waitForFunction(id => document.querySelector(`.readingOutlinePanel a[href="#${id}"]`)?.getAttribute("aria-current") === "location", id);
  }
  await page.setViewportSize({ width: 900, height: 320 });
  for (const index of [sectionCount - 1, Math.floor(sectionCount / 2), 0]) {
    const section = page.locator(".articleSection").nth(index);
    const id = await section.getAttribute("id");
    await section.evaluate(el => el.scrollIntoView({ block: "start", behavior: "instant" }));
    await page.waitForFunction(id => document.querySelector(`.readingOutlinePanel a[href="#${id}"]`)?.getAttribute("aria-current") === "location", id);
  }
  await outline.focus(); await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.querySelector(".readingOutlineTrigger")?.getAttribute("aria-expanded") === "true");
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 1440, height: 900 });
  const analysis = page.locator(".articleAnalysis");
  if (await analysis.count()) {
    await analysis.locator("summary").focus();
    await page.keyboard.press("Enter");
    await analysis.evaluate(el => el.open);
    await page.keyboard.press("Enter");
  }
  const qualifications = page.locator("#article-verdict .articleQualifications");
  let inFlight = null;
  if (await qualifications.count()) {
    // Sample the document position while the browser scrolls the focused summary into view.
    await page.evaluate(() => {
      window.__scrollSamples = [];
      const tick = () => { window.__scrollSamples.push([Math.round(performance.now()), Math.round(scrollY)]); if (window.__scrollSamples.length < 240) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    });
    await qualifications.locator("summary").focus();
    await page.keyboard.press("Enter");
    await qualifications.evaluate(el => el.open);
    await page.keyboard.press("Enter");
    inFlight = await page.evaluate(() => {
      const samples = window.__scrollSamples;
      const tail = samples.slice(-6);
      return { before: samples[0]?.[1], last: samples.at(-1)?.[1], tail, moving: tail.length > 2 && tail.at(-1)[1] !== tail.at(-3)[1] };
    });
  }
  if (variant === "settle") {
    await page.evaluate(() => new Promise(resolve => {
      let timer = 0;
      const finish = () => { window.removeEventListener("scroll", onScroll); resolve(); };
      const onScroll = () => { window.clearTimeout(timer); timer = window.setTimeout(finish, 120); };
      window.addEventListener("scroll", onScroll, { passive: true });
      timer = window.setTimeout(finish, 120);
    }));
  }
  await page.locator(".articleSection").last().evaluate(el => el.scrollIntoView({ block: "start", behavior: "instant" }));
  let ok = true;
  try {
    await page.waitForFunction(() => document.querySelector(".readingOutlinePanel a:last-child")?.getAttribute("aria-current") === "location", null, { timeout: 3000 });
  } catch { ok = false; }
  await page.waitForTimeout(400);
  const end = await page.evaluate(() => ({ scrollY: Math.round(scrollY), lastTop: Math.round([...document.querySelectorAll(".articleSection")].at(-1).getBoundingClientRect().top) }));
  if (!ok) failures++;
  samples.push({ run, ok, end, inFlight: inFlight && { before: inFlight.before, last: inFlight.last, moving: inFlight.moving } });
  if (!ok || run <= 2) console.log(JSON.stringify({ run, ok, end, inFlight: inFlight && { before: inFlight.before, last: inFlight.last, moving: inFlight.moving, tail: inFlight.tail } }));
  await context.close();
}
const moving = samples.filter(s => s.inFlight?.moving).length;
console.log(`${variant}: ${failures}/${runs} failed; smooth scroll still moving at the final jump in ${moving}/${runs} runs`);
await browser.close();
