// R60 — проверяем измеряемые утверждения из комментариев патча C26–C29.
// Это зонд, а не визуальная приёмка: продуктовые файлы не меняются.
// Утверждения взяты дословно из src/styles/home/cover-reel.css головы 9bd677f.
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "/tmp/wt-iris/node_modules/playwright-core/index.mjs";

const base = process.env.BASE_URL ?? "http://127.0.0.1:3919";
const out = mkdtempSync(join(tmpdir(), "dmr-r60-claims-"));
const browser = await chromium.launch({ executablePath: "/tmp/chromium", headless: true, args: ["--no-sandbox"] });

const geometry = () => {
  const track = document.querySelector(".coverReelTrack");
  const cards = [...document.querySelectorAll(".coverReelCard")];
  const links = cards.map((c) => c.querySelector(".coverReelLink"));
  const box = (e) => { const b = e.getBoundingClientRect(); return { left: +b.left.toFixed(2), right: +b.right.toFixed(2), width: +b.width.toFixed(2), height: +b.height.toFixed(2), top: +b.top.toFixed(2), bottom: +b.bottom.toFixed(2) }; };
  const style = getComputedStyle(track);
  const buttons = [...document.querySelectorAll(".coverReelNav button")];
  const gap = links.length > 1 ? +(links[1].getBoundingClientRect().left - links[0].getBoundingClientRect().right).toFixed(2) : null;
  // Насколько соседняя карточка выглядывает внутрь видимой полосы трека.
  const trackBox = track.getBoundingClientRect();
  const slivers = links.map((l, i) => {
    if (i === 0) return 0;
    const b = l.getBoundingClientRect();
    const visible = Math.max(0, Math.min(b.right, trackBox.right) - Math.max(b.left, trackBox.left));
    return +visible.toFixed(2);
  });
  return {
    viewport: innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
    documentHeight: document.documentElement.scrollHeight,
    trackPaddingInline: style.paddingInlineStart + "/" + style.paddingInlineEnd,
    trackMarginInline: style.marginInlineStart + "/" + style.marginInlineEnd,
    trackScrollLeft: +track.scrollLeft.toFixed(2),
    trackScrollWidth: track.scrollWidth,
    trackClientWidth: track.clientWidth,
    trackBox: box(track),
    cards: links.map(box),
    gap,
    neighbourSlivers: slivers,
    cardOverflowsViewport: links.map((l) => +(l.getBoundingClientRect().right - innerWidth).toFixed(2)),
    navDisabled: buttons.map((b) => b.disabled),
    activeElement: document.activeElement?.className ?? null,
  };
};

const results = { head: "9bd677f524057f7c9a8a88f325ce4b49a1e846f5", baseUrl: base, partA: [], partB: [], partC: [] };

// ── Часть A: геометрия узких широт, утверждение РЕД.86 ──────────────────────────
for (const width of [320, 360, 390, 430]) {
  const ctx = await browser.newContext({ viewport: { width, height: 720 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, colorScheme: "dark" });
  const page = await ctx.newPage();
  await page.goto(`${base}/`, { waitUntil: "load" });
  await page.waitForTimeout(1800);
  await page.locator(".coverReelTrack").scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  const before = await page.evaluate(geometry);
  // «next» доходит до конца и выключается: жмём до упора, не больше 12 раз.
  const next = page.locator(".coverReelNav button").nth(1);
  const clicks = [];
  for (let i = 0; i < 12; i += 1) {
    if (await next.isDisabled()) break;
    await next.click({ force: true });
    await page.waitForTimeout(450);
    const state = await page.evaluate(() => {
      const t = document.querySelector(".coverReelTrack");
      return { scrollLeft: +t.scrollLeft.toFixed(2), max: t.scrollWidth - t.clientWidth, disabled: [...document.querySelectorAll(".coverReelNav button")].map((b) => b.disabled) };
    });
    clicks.push(state);
    if (state.disabled[1]) break;
  }
  const after = await page.evaluate(geometry);
  results.partA.push({ width, before, clicks, after });
  await ctx.close();
}

// ── Часть B: жёлоб фокуса, утверждение РЕД.84 ───────────────────────────────────
for (const width of [390, 1440]) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "dark" });
  const page = await ctx.newPage();
  await page.goto(`${base}/`, { waitUntil: "load" });
  await page.waitForTimeout(1800);
  await page.locator(".coverReelTrack").scrollIntoViewIfNeeded();
  await page.mouse.move(2, 2);
  await page.waitForTimeout(500);
  const rest = await page.evaluate(geometry);
  // Настоящий клавиатурный фокус: :focus-visible не включается от .focus().
  let tabs = 0;
  while (tabs < 60) {
    await page.keyboard.press("Tab");
    tabs += 1;
    if (await page.evaluate(() => document.activeElement?.classList.contains("coverReelLink"))) break;
  }
  await page.waitForTimeout(500);
  const focused = await page.evaluate(geometry);
  const ringFacts = await page.evaluate(() => {
    const link = document.activeElement;
    const track = document.querySelector(".coverReelTrack");
    const s = getComputedStyle(link);
    const b = link.getBoundingClientRect();
    const t = track.getBoundingClientRect();
    const offset = Number.parseFloat(s.outlineOffset) || 0;
    const w = Number.parseFloat(s.outlineWidth) || 0;
    return {
      focusVisible: link.matches(":focus-visible"),
      outline: s.outlineWidth + " " + s.outlineStyle + " " + s.outlineColor,
      outlineOffset: s.outlineOffset,
      ringLeft: +(b.left - offset - w).toFixed(2),
      ringRight: +(b.right + offset + w).toFixed(2),
      trackLeft: +t.left.toFixed(2),
      trackRight: +t.right.toFixed(2),
      ringLeftInsideTrack: b.left - offset - w >= t.left - 0.5,
      ringRightInsideTrack: b.right + offset + w <= t.right + 0.5,
    };
  });
  // Прокрутка указателем при фокусе внутри, затем снятие фокуса.
  await page.locator(".coverReelTrack").hover();
  await page.mouse.wheel(400, 0);
  await page.waitForTimeout(700);
  const scrolledFocused = await page.evaluate(geometry);
  await page.evaluate(() => document.activeElement?.blur());
  await page.mouse.move(2, 2);
  await page.waitForTimeout(700);
  const blurred = await page.evaluate(geometry);
  results.partB.push({ width, tabs, rest, focused, ringFacts, scrolledFocused, blurred });
  await ctx.close();
}

// ── Часть C: контроль «широты >= 430 не изменились» ─────────────────────────────
// Изолированный зонд: возвращаем старое объявление только в этой странице и
// сравниваем геометрию. Это НЕ визуальная приёмка и не правка продукта.
for (const width of [430, 760, 820, 1440]) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "dark" });
  const page = await ctx.newPage();
  await page.goto(`${base}/`, { waitUntil: "load" });
  await page.waitForTimeout(1500);
  await page.locator(".coverReelTrack").scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const current = await page.evaluate(geometry);
  await page.addStyleTag({ content: "@media (max-width:760px){.coverReelLink{min-height:220px;}}" });
  await page.waitForTimeout(400);
  const withOldFloor = await page.evaluate(geometry);
  results.partC.push({
    width,
    currentCards: current.cards,
    oldFloorCards: withOldFloor.cards,
    identical: JSON.stringify(current.cards) === JSON.stringify(withOldFloor.cards),
    currentGap: current.gap,
    oldFloorGap: withOldFloor.gap,
  });
  await ctx.close();
}

await browser.close();
writeFileSync(join(out, "patch-claims.json"), JSON.stringify(results, null, 2) + "\n");
for (const row of results.partA) {
  console.log(`A ${row.width}: card ${row.before.cards[0].width}x${row.before.cards[0].height} gap=${row.before.gap} overflow=${row.before.cardOverflowsViewport[0]} navDisabled=${JSON.stringify(row.before.navDisabled)} -> after ${JSON.stringify(row.after.navDisabled)} scrollLeft=${row.after.trackScrollLeft}/${row.after.trackScrollWidth - row.after.trackClientWidth}`);
}
for (const row of results.partB) {
  console.log(`B ${row.width}: rest padding=${row.rest.trackPaddingInline} slivers=${JSON.stringify(row.rest.neighbourSlivers)} | focused padding=${row.focused.trackPaddingInline} cardLeft ${row.rest.cards[0].left}->${row.focused.cards[0].left} scroll ${row.rest.trackScrollLeft}->${row.focused.trackScrollLeft} docH ${row.rest.documentHeight}->${row.focused.documentHeight} ring=${JSON.stringify(row.ringFacts.ringLeftInsideTrack)}/${JSON.stringify(row.ringFacts.ringRightInsideTrack)} | blurred padding=${row.blurred.trackPaddingInline} slivers=${JSON.stringify(row.blurred.neighbourSlivers)}`);
}
for (const row of results.partC) console.log(`C ${row.width}: identical=${row.identical} gap ${row.currentGap} -> ${row.oldFloorGap}`);
