// Real far-trigger flow on the legacy dive: finish the FEAR room, then tab to
// "Вернуться в SIRIUS" (below the fold) and press Enter while the browser's
// smooth scroll to that button is still running. The room change focuses the
// title and scrolls it into view instantly (dive-experience.tsx:28-33).
//   node dive-return-race.mjs <width> <height> <delayMs|control|tab> <runs>
import { chromium } from "playwright-core";
const base = process.env.BASE_URL ?? "http://127.0.0.1:3212";
const width = Number(process.argv[2] ?? 390), height = Number(process.argv[3] ?? 844);
const mode = process.argv[4] ?? "0";
const delay = Number(mode);
const runs = Number(process.argv[5] ?? 20);
const url = `${base}/films/the-truman-show/dive?legacy=1&spoilers=full`;
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
const settle = page => page.evaluate(() => new Promise(resolve => {
  let timer = 0;
  const finish = () => { window.removeEventListener("scroll", onScroll); setTimeout(resolve, 400); };
  const onScroll = () => { clearTimeout(timer); timer = setTimeout(finish, 400); };
  window.addEventListener("scroll", onScroll, { passive: true });
  timer = setTimeout(finish, 400);
}));
const state = page => page.evaluate(() => {
  const title = document.querySelector(".diveRoomFocus");
  const rect = title.getBoundingClientRect();
  const expected = (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0) + (parseFloat(getComputedStyle(title).scrollMarginBlockStart) || 0);
  return { room: document.querySelector(".diveStandalone")?.dataset.room, top: Math.round(rect.top * 10) / 10, expected,
    scrollY: Math.round(scrollY), docOffset: Math.round(rect.top + scrollY), visible: rect.bottom > 0 && rect.top < innerHeight,
    focused: document.activeElement === title, scrollHeight: document.documentElement.scrollHeight };
});
const finishRoom = async page => {
  await page.waitForFunction(() => {
    const button = document.querySelector('.diveRoomRail button[data-room-id="sirius"]');
    if (!button || document.querySelector(".diveStandalone")?.dataset.room === undefined) return false;
    button.click();
    return document.querySelector(".diveStandalone")?.dataset.room === "sirius";
  }, null, { timeout: 15000 });
  await page.waitForFunction(() => {
    const button = document.querySelector('.diveRoomRail button[data-room-id="fear"]');
    button.click();
    return document.querySelector(".diveStandalone")?.dataset.room === "fear";
  }, null, { timeout: 15000 });
  await page.waitForFunction(() => document.querySelector(".fearJourney")?.dataset.fearStep === "0", null, { timeout: 15000 });
  for (const [choice, next] of [[true, "1"], [false, "2"], [true, "3"]]) {
    if (choice) await page.locator(".fearJourney .diveChoice").first().click();
    await page.locator(".fearJourney .divePrimary").click();
    await page.waitForFunction(next => document.querySelector(".fearJourney")?.dataset.fearStep === next, next, { timeout: 15000 });
  }
};
let misses = 0, notFocused = 0, notVisible = 0, wrongRoom = 0, inFlight = 0;
const ends = new Map();
for (let run = 1; run <= runs; run++) {
  const context = await browser.newContext({ viewport: { width, height }, locale: "ru-RU" });
  const page = await context.newPage();
  await page.goto(url);
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  await finishRoom(page);
  await settle(page);
  if (mode === "control") {
    await page.evaluate(() => document.querySelector(".fearJourney .diveChoice").scrollIntoView({ block: "center", behavior: "instant" }));
    await page.waitForTimeout(300);
    await page.locator(".fearJourney .diveChoice").click();
  } else if (mode === "tab") {
    // Real keys: from the top of the page, press Tab until the browser's own
    // focus handling lands on "Вернуться в SIRIUS", then Enter straight away.
    await page.evaluate(() => { window.scrollTo({ top: 0, behavior: "instant" }); document.activeElement?.blur(); });
    await page.waitForTimeout(150);
    let presses = 0;
    for (; presses < 40; presses++) {
      await page.keyboard.press("Tab");
      if (await page.evaluate(() => document.activeElement?.textContent?.trim() === "Вернуться в SIRIUS")) break;
    }
    const atTrigger = await page.evaluate(() => Math.round(scrollY));
    if (atTrigger > 0) inFlight++;
    if (run === 1) console.log("tab presses:", presses + 1, "scrollY at Enter:", atTrigger);
    await page.keyboard.press("Enter");
  } else {
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.waitForTimeout(150);
    const geometry = await page.evaluate(() => {
      const button = document.querySelector(".fearJourney .diveChoice");
      const rect = button.getBoundingClientRect();
      button.focus();
      return { top: Math.round(rect.top), height: Math.round(rect.height), scrollHeight: document.documentElement.scrollHeight };
    });
    if (delay > 0) await page.waitForTimeout(delay);
    const atTrigger = await page.evaluate(() => Math.round(scrollY));
    if (atTrigger > 0) inFlight++;
    if (run === 1) console.log("geometry:", JSON.stringify(geometry), "scrollY at trigger:", atTrigger);
    await page.keyboard.press("Enter");
  }
  await page.waitForFunction(() => document.querySelector(".diveStandalone")?.dataset.room === "sirius", null, { timeout: 10000 }).catch(() => {});
  await settle(page);
  await page.waitForTimeout(200);
  const after = await state(page);
  const targetTop = Math.min(after.expected, after.docOffset);
  const landed = Math.abs(after.top - targetTop) <= 2;
  if (after.room !== "sirius") wrongRoom++;
  if (!landed) misses++;
  if (!after.focused) notFocused++;
  if (!after.visible) notVisible++;
  ends.set(after.scrollY, (ends.get(after.scrollY) ?? 0) + 1);
  if (!landed || run <= 2) console.log(`run ${run}: ${landed ? "landed" : "MISS"} ${JSON.stringify(after)}`);
  await context.close();
}
const distribution = [...ends.entries()].sort((a, b) => a[0] - b[0]).map(([y, n]) => `${y}×${n}`).join(", ");
console.log(`${width}x${height} ${mode === "control" ? "control (mouse click, button in view)" : mode === "tab" ? "real Tab keys to the button, Enter immediately" : `keyboard, Enter ${delay} ms after focus()`}: ${misses}/${runs} missed, ${notVisible}/${runs} title off-screen, ${notFocused}/${runs} title not focused, ${wrongRoom}/${runs} room unchanged, ${inFlight}/${runs} scroll in flight at Enter; final scrollY: ${distribution}`);
await browser.close();
