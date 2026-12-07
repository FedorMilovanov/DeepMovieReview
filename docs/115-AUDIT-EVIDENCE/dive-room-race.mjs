// Can the product's instant scroll lose to a focus()-driven smooth scroll?
// src/components/film-article/dive-experience.tsx:28-33 focuses the room title
// and scrolls it into view instantly when the room changes. A keyboard reader
// who is far down the page and tabs back to a room button starts a CSS smooth
// scroll (src/styles/shell/base.css:9) before activating it.
//   node dive-room-race.mjs <keyboard|control> <delayMs> <runs>
import { chromium } from "playwright-core";
const base = process.env.BASE_URL ?? "http://127.0.0.1:3212";
const mode = process.argv[2] ?? "keyboard";
const delay = Number(process.argv[3] ?? 0);
const runs = Number(process.argv[4] ?? 30);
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
    focused: document.activeElement === title };
});
let misses = 0, notFocused = 0, notVisible = 0, wrongRoom = 0;
const ends = new Map();
for (let run = 1; run <= runs; run++) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "ru-RU" });
  const page = await context.newPage();
  await page.goto(url);
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  // Prove hydration: a programmatic click must change the room, then go back.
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
  await settle(page);
  const before = await state(page);
  if (mode === "control") {
    // The button is already in view: a mouse click, no scroll in flight.
    await page.locator('.diveRoomRail button[data-room-id="memory"]').click();
  } else {
    // The real keyboard path: tab back to a room button from the bottom of the room, then Enter.
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
    await page.waitForTimeout(150);
    await page.evaluate(() => document.querySelector('.diveRoomRail button[data-room-id="memory"]').focus());
    if (delay > 0) await page.waitForTimeout(delay);
    await page.keyboard.press("Enter");
  }
  await page.waitForFunction(() => document.querySelector(".diveStandalone")?.dataset.room === "memory", null, { timeout: 10000 }).catch(() => {});
  await settle(page);
  await page.waitForTimeout(200);
  const after = await state(page);
  // The title sits 128 px from the document top, so the landing line it can reach is min(expected, docOffset).
  const targetTop = Math.min(after.expected, after.docOffset);
  const landed = Math.abs(after.top - targetTop) <= 2;
  if (after.room !== "memory") wrongRoom++;
  if (!landed) misses++;
  if (!after.focused) notFocused++;
  if (!after.visible) notVisible++;
  ends.set(after.scrollY, (ends.get(after.scrollY) ?? 0) + 1);
  if (!landed || run <= 2) console.log(`run ${run}: ${landed ? "landed" : "MISS"} ${JSON.stringify({ before: { scrollY: before.scrollY, docOffset: before.docOffset, expected: before.expected }, after })}`);
  await context.close();
}
const distribution = [...ends.entries()].sort((a, b) => a[0] - b[0]).map(([y, n]) => `${y}×${n}`).join(", ");
console.log(`${mode === "control" ? "control (mouse click, button in view)" : `keyboard, Enter ${delay} ms after focus()`}: ${misses}/${runs} missed the landing line, ${notVisible}/${runs} title off-screen, ${notFocused}/${runs} title not focused, ${wrongRoom}/${runs} room unchanged; final scrollY: ${distribution}`);
await browser.close();
