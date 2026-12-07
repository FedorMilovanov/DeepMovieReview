/** Real-browser SIRIUS acceptance. Usage: CHROME_BIN=... node scripts/investigation-audit.mjs [base] */
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";

async function revealSpoilers(page) {
  const settings = page.locator("[data-investigation-settings]");
  if (!(await settings.evaluate((el) => el.open)))
    await settings.locator(":scope > summary").click();
}
const base = process.argv[2] ?? "http://127.0.0.1:3000";
const out = process.env.DMR_INVESTIGATION_AUDIT_OUT ?? "browser-audit/investigation";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  headless: true,
  args: ["--no-sandbox"],
});
const results = [];
const dive = "/films/the-truman-show/dive";
try {
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [430, 932],
    [768, 1024],
    [1280, 800],
    [1440, 900],
    [1920, 1080],
  ]) {
    const context = await browser.newContext({
      viewport: { width, height },
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(base, { waitUntil: "networkidle" });
    await page.getByRole("link", { name: /Выбрать фильм/ }).click();
    await page
      .locator('#films a[href="/films/the-truman-show"]')
      .first()
      .click();
    await page.getByRole("link", { name: "Начать погружение →" }).click();
    await page
      .getByRole("heading", { name: "Улика на утренней улице" })
      .waitFor();
    const initial = page.locator('input[name="initial"]').first();
    await initial.check();
    await page.getByText("Канал 01", { exact: false }).first().click();
    const evidenceButton = page
      .getByRole("button", { name: /Прожектор/ })
      .first();
    await evidenceButton.click();
    await page.getByRole("dialog").waitFor({ state: "visible" });
    await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
    const dialogAxe = await page.evaluate(async () =>
      (await window.axe.run(document.querySelector("dialog"))).violations.map(
        (v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length }),
      ),
    );
    assert.deepEqual(dialogAxe, [], "dialog axe violations");
    await page.screenshot({ path: `${out}/${width}-evidence.png` });
    await page.keyboard.press("Escape");
    assert.equal(
      await evidenceButton.evaluate((el) => el === document.activeElement),
      true,
      "dialog restores focus",
    );
    await page.getByRole("link", { name: "← Вернуться к чтению" }).click();
    await page.getByRole("link", { name: "Начать погружение →" }).click();
    await page.waitForFunction(
      () => !document.querySelector("textarea")?.disabled,
    );
    await page.waitForFunction(
      () => document.querySelector('input[name="initial"]')?.checked,
    );
    assert.equal(
      await initial.isChecked(),
      true,
      "initial hypothesis persists across reading",
    );
    await page
      .getByText("Карта исследования · 01 / SIRIUS", { exact: true })
      .click();
    await page.getByRole("link", { name: "01 / SIRIUS", exact: true }).click();
    const note = page.getByRole("textbox", {
      name: "Моя опора и оставшийся вопрос",
    });
    await note.fill("Локальная заметка: проверить независимость источника.");
    await page.locator('input[name="revised"]').last().check();
    await page
      .getByRole("button", { name: "Зафиксировать исследование", exact: true })
      .click();
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForFunction(
      () => !document.querySelector("textarea")?.disabled,
    );
    assert.equal(
      await note.inputValue(),
      "Локальная заметка: проверить независимость источника.",
    );
    await revealSpoilers(page);
    // The five rungs have one vocabulary (`SPOILER_LEVEL_NAMES`). This audit
    // used to find the MINOR link by a private label the dive owned — «Ранние» —
    // while every other surface on the same page said «ранние повороты». The
    // dive now reads the shared map, so the link is named the way a reader is
    // told about it everywhere else.
    await page
      .getByRole("link", { name: /^(?:Ранние повороты|ранние повороты)$/i })
      .click();
    await page.waitForURL(
      (url) => url.searchParams.get("spoilers") === "minor",
    );
    await revealSpoilers(page);
    // Same shared vocabulary: `SPOILER_LEVEL_NAMES.NONE` is «без спойлеров»,
    // and the option's capitalisation comes from CSS, not from the string.
    await page
      .getByRole("link", { name: /^без спойлеров$/i })
      .click();
    await page.waitForURL((url) => !url.searchParams.has("spoilers"));
    await page.waitForFunction(
      () => !document.querySelector("textarea")?.disabled,
    );
    assert.equal(
      await note.inputValue(),
      "Локальная заметка: проверить независимость источника.",
    );
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
      "no horizontal overflow",
    );
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: `${out}/${width}-opening.png` });
    assert.deepEqual(errors, [], "no page errors");
    await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
    const axe = await page.evaluate(async () =>
      (await window.axe.run()).violations.map((v) => ({
        id: v.id,
        impact: v.impact,
        nodes: v.nodes.length,
      })),
    );
    assert.deepEqual(axe, [], "page axe violations");
    results.push({ width, height, journey: "passed", errors, axe, dialogAxe });
    await context.close();
  }
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  await page.goto(base + dive, { waitUntil: "networkidle" });
  const lens = page.getByText("История", { exact: true });
  await lens.click();
  assert.equal(await lens.evaluate((el) => el.parentElement.open), true);
  assert.equal(
    await page.locator('input[name="initial"]').first().isDisabled(),
    true,
  );
  results.push({ noJS: "native disclosures and reading remain available" });
  await context.close();
  for (const mode of ["keyboard", "corrupt", "blocked", "unknown"]) {
    const c = await browser.newContext({
      viewport: { width: 390, height: 844 },
    });
    if (mode === "corrupt")
      await c.addInitScript(() =>
        localStorage.setItem("dmr:investigation:v1:the-truman-show", "{bad"),
      );
    if (mode === "blocked")
      await c.addInitScript(() => {
        Object.defineProperty(window, "localStorage", {
          get() {
            throw new DOMException("Denied", "SecurityError");
          },
        });
      });
    const p = await c.newPage();
    await p.goto(base + dive + (mode === "unknown" ? "?act=missing" : ""), {
      waitUntil: "networkidle",
    });
    await p.waitForFunction(
      () => !document.querySelector("textarea")?.disabled,
    );
    if (mode === "keyboard") {
      const channel = p.getByText("Канал 01", { exact: false }).first();
      await channel.focus();
      await p.keyboard.press("Enter");
      const button = p.getByRole("button", { name: /Прожектор/ }).first();
      await button.focus();
      await p.keyboard.press("Enter");
      await p.getByRole("dialog").waitFor({ state: "visible" });
      for (let i = 0; i < 8; i++) {
        await p.keyboard.press("Tab");
        assert.equal(
          await p.evaluate(() =>
            Boolean(document.activeElement?.closest("dialog")),
          ),
          true,
        );
      }
      await p.keyboard.press("Escape");
      assert.equal(
        await button.evaluate((el) => document.activeElement === el),
        true,
      );
    }
    if (mode === "corrupt" || mode === "blocked") {
      await p.getByRole("textbox").fill("Temporary local note");
      assert.equal(
        await p.getByRole("textbox").inputValue(),
        "Temporary local note",
      );
      assert.ok(await p.getByRole("status").first().textContent());
    }
    if (mode === "unknown")
      await p
        .getByText("Такого акта нет. Показано доступное исследование.")
        .waitFor();
    results.push({ mode, result: "passed" });
    await c.close();
  }
} finally {
  writeFileSync(`${out}/report.json`, JSON.stringify(results, null, 2));
  await browser.close();
}
console.log(JSON.stringify(results, null, 2));
