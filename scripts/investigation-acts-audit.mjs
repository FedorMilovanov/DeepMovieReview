/** Contract mechanics acceptance against a running build. No native AT claim. */
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";
async function revealSpoilers(page) {
  const settings = page.locator("[data-investigation-settings]");
  if (!(await settings.evaluate((el) => el.open)))
    await settings.locator(":scope > summary").click();
}
const base = process.argv[2] ?? "http://127.0.0.1:3000";
const path = "/films/the-truman-show/dive";
const out = "browser-audit/investigation-acts";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: ["--no-sandbox"],
});
const results = [];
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
    page.on("pageerror", (e) => errors.push(e.message));
    for (const [act, heading] of [
      ["craft-fear", "Форма, память и условие выбора"],
      ["bonds", "Отношения: событие и прочтение"],
      ["decision-fog", "Кто что знает в момент решения?"],
      ["battle", "Сравнение без победителя"],
      ["synthesis", "От наблюдения к нравственному суждению"],
    ]) {
      await page.goto(base + path + `?spoilers=full&act=${act}`, {
        waitUntil: "networkidle",
      });
      await page.getByRole("heading", { name: heading, exact: true }).waitFor();
      await page.waitForFunction(
        () => !document.querySelector("textarea")?.disabled,
      );
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
      );
      await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
      const axe = await page.evaluate(async () =>
        (await window.axe.run()).violations.map((v) => ({
          id: v.id,
          nodes: v.nodes.length,
        })),
      );
      assert.deepEqual(axe, [], `${act}: axe`);
      if (act === "craft-fear")
        await page
          .locator("#mechanic-title")
          .locator("..")
          .locator("input[type=radio]")
          .first()
          .check();
      if (act === "decision-fog") {
        const reading = page.locator("[data-decision-reading]");
        await page.locator('input[name="decision-option"]').first().check();
        await reading.getByText(/этот вариант отмечен как доступный/).waitFor();
        await page.locator('input[name="decision-option"]').nth(2).check();
        await reading
          .getByText(/этот вариант не отмечен как доступный/)
          .waitFor();
        assert.equal(await reading.getByRole("button").count(), 0);
        const basis = reading.getByRole("link").first();
        const href = await basis.getAttribute("href");
        assert.match(href, /spoilers=full#evidence-truman-ev-/);
        await page.reload({ waitUntil: "networkidle" });
        await page
          .locator("[data-decision-reading]")
          .getByText(/этот вариант не отмечен как доступный/)
          .waitFor();
        assert.equal(
          await page
            .locator('input[name="decision-option"]')
            .nth(2)
            .isChecked(),
          true,
        );
        if (width === 390) {
          await page
            .locator("[data-decision-reading]")
            .getByRole("link")
            .first()
            .click();
          await page.waitForURL(base + href);
          await page
            .locator(`[id="${href.split("#")[1]}"]`)
            .waitFor({ state: "visible" });
          await page.goBack({ waitUntil: "networkidle" });
          await page
            .locator("[data-decision-reading]")
            .getByText(/этот вариант не отмечен как доступный/)
            .waitFor();
        }
        await page
          .getByText("Давление и блага, которые приходится взвешивать", {
            exact: true,
          })
          .click();
        await page
          .getByRole("heading", { name: "Безопасность и близкие", exact: true })
          .waitFor();
        if (width === 390 || width === 1440) {
          await page
            .locator("[data-decision-reading]")
            .scrollIntoViewIfNeeded();
          await page.screenshot({
            path: `${out}/decision-reading-${width}.png`,
          });
        }
        await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
        assert.deepEqual(
          await page.evaluate(async () =>
            (await window.axe.run()).violations.map((v) => v.id),
          ),
          [],
        );
      }
      if (act === "battle") {
        await page.getByRole("textbox").fill("BATTLE KEEP NOTE");
        for (const stalePair of [
          ["retired-side-one", "retired-side-two"],
          ["truman", "retired-side-two"],
        ]) {
          await page.evaluate((pair) => {
            const key = "dmr:investigation:v1:the-truman-show";
            const state = JSON.parse(localStorage.getItem(key));
            state.acts["truman-act-battle"].comparedBattlePair = pair;
            localStorage.setItem(key, JSON.stringify(state));
          }, stalePair);
          await page.reload({ waitUntil: "networkidle" });
          await page.locator("[data-battle-recovery]").waitFor();
          assert.equal(
            await page.getByRole("textbox").inputValue(),
            "BATTLE KEEP NOTE",
          );
          assert.deepEqual(
            await page
              .locator('input[name^="battle-"]:checked')
              .evaluateAll((els) => els.map((el) => el.value)),
            ["truman", "havel"],
          );
          assert.match(
            await page.locator("[data-battle-pair]").innerText(),
            /Труман.*Вацлав Гавел/,
          );
        }
        await page.getByText("Знание", { exact: true }).click();
        const knowledge = page
          .locator("details")
          .filter({ has: page.locator("summary", { hasText: /^Знание$/ }) });
        assert.equal(await knowledge.getByRole("heading").count(), 2);
        assert.equal(
          await knowledge
            .getByRole("list", {
              name: "Источники: Вацлав Гавел · Знание",
              exact: true,
            })
            .getByRole("link")
            .count(),
          2,
        );
        const swap = page.getByRole("button", {
          name: "Поменять позиции местами",
          exact: true,
        });
        await swap.focus();
        await page.keyboard.press("Space");
        await page.waitForFunction(() =>
          document
            .querySelector("[data-battle-pair]")
            ?.textContent?.includes("Вацлав Гавел и Труман"),
        );
        assert.equal(await page.locator("[data-battle-recovery]").count(), 0);
        assert.deepEqual(
          await knowledge.getByRole("heading").allTextContents(),
          ["Вацлав Гавел", "Труман Бёрбанк"],
        );
        await page.reload({ waitUntil: "networkidle" });
        await page.waitForFunction(() =>
          document
            .querySelector("[data-battle-pair]")
            ?.textContent?.includes("Вацлав Гавел и Труман"),
        );
        assert.equal(
          await page.getByRole("textbox").inputValue(),
          "BATTLE KEEP NOTE",
        );
        await page.getByText("Знание", { exact: true }).click();
        await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
        assert.deepEqual(
          await page.evaluate(async () =>
            (await window.axe.run()).violations.map((v) => v.id),
          ),
          [],
        );
        assert.equal(
          await page.evaluate(
            () => document.documentElement.scrollWidth > innerWidth,
          ),
          false,
        );
        if (width === 390 || width === 1440) {
          await page.locator("[data-battle-pair]").scrollIntoViewIfNeeded();
          await page.screenshot({ path: `${out}/battle-reading-${width}.png` });
        }
      }
      if (width === 390 || width === 1440) {
        await page.locator("#mechanic-title").scrollIntoViewIfNeeded();
        await page.screenshot({ path: `${out}/${act}-${width}.png` });
      }
      results.push({
        width,
        height,
        act,
        axe,
        ...(act === "battle"
          ? {
              stalePairRecovery: "both and one retired side passed",
              keyboardSwapAndReload: "passed",
              cellSources: "passed",
            }
          : {}),
      });
      console.log(`PASS investigation act ${act} ${width}x${height}`);
    }
    assert.deepEqual(errors, []);
    await context.close();
  }
  for (const width of [320, 390, 430, 768, 1280, 1440, 1920]) {
    const noJs = await browser.newContext({
      viewport: { width, height: 900 },
      javaScriptEnabled: false,
    });
    try {
      const page = await noJs.newPage();
      await page.goto(base + path + "?spoilers=ending&act=decision-fog", {
        waitUntil: "load",
      });
      await page
        .getByText("Доступность вариантов и их основания", { exact: true })
        .click();
      assert.equal(
        await page
          .getByText("Не отмечен как доступный в момент решения.", {
            exact: true,
          })
          .isVisible(),
        true,
      );
      const fallback = page
        .getByRole("link", { name: /Основание \d+ в реестре →/, exact: true })
        .first();
      const href = await fallback.getAttribute("href");
      assert.match(href, /spoilers=ending#evidence-/);
      await fallback.click();
      await page.waitForURL(base + href);
      await page
        .locator(`[id="${href.split("#")[1]}"]`)
        .waitFor({ state: "visible" });
      results.push({
        width,
        mode: "no-js",
        decisionAvailabilityAndEvidence: "passed",
      });
      await page.goto(base + path + "?spoilers=ending&act=battle", {
        waitUntil: "load",
      });
      assert.match(
        await page.locator("[data-battle-pair]").innerText(),
        /Труман.*Вацлав Гавел/,
      );
      assert.equal(
        await page
          .getByRole("button", {
            name: "Поменять позиции местами",
            exact: true,
          })
          .isDisabled(),
        true,
      );
      await page.getByText("Знание", { exact: true }).click();
      assert.equal(
        await page
          .getByRole("list", {
            name: "Источники: Вацлав Гавел · Знание",
            exact: true,
          })
          .getByRole("link")
          .first()
          .isVisible(),
        true,
      );
      results.push({ width, mode: "no-js", battlePairAndCellSource: "passed" });
      console.log(`PASS investigation act no-js ${width}`);
    } finally {
      await noJs.close();
    }
  }
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  await page.goto(base + path, { waitUntil: "networkidle" });
  await page.waitForFunction(
    () => !document.querySelector("textarea")?.disabled,
  );
  await page.getByRole("textbox").fill("SIRIUS KEEP NOTE");
  await page.evaluate(() => {
    for (const details of document.querySelectorAll("details")) {
      if (
        details
          .querySelector(":scope > summary")
          ?.textContent?.includes("Канал 01") ||
        details.querySelector(":scope > summary")?.textContent === "История"
      )
        details.open = true;
    }
  });
  await page.waitForFunction(() => {
    const state = JSON.parse(
      localStorage.getItem("dmr:investigation:v1:the-truman-show"),
    );
    const act = state.acts["truman-act-sirius"];
    return (
      act.exploredChannelIds.includes("channel-object") &&
      act.inspectedLensKeys.includes("story")
    );
  });
  await page.goto(base + path + "?act=bonds", { waitUntil: "networkidle" });
  await page
    .getByRole("heading", { name: "Этот акт закрыт выбранным уровнем" })
    .waitFor();
  assert.equal(
    await page
      .getByRole("heading", { name: "Отношения: событие и прочтение" })
      .count(),
    0,
  );
  assert.equal(new URL(page.url()).searchParams.has("spoilers"), false);
  await page
    .getByRole("link", { name: "Разрешить и открыть акт", exact: true })
    .click();
  await page
    .getByRole("heading", { name: "Отношения: событие и прочтение" })
    .waitFor();
  assert.equal(new URL(page.url()).searchParams.get("spoilers"), "major");
  await page.waitForFunction(
    () => !document.querySelector("textarea")?.disabled,
  );
  await page.getByRole("textbox").fill("BONDS PRIVATE NOTE");
  await revealSpoilers(page);
  await page.getByRole("link", { name: "Без спойлеров", exact: true }).click();
  await page
    .getByText(/Сохранённые исследования более глубоких уровней скрыты/)
    .waitFor();
  assert.equal(
    await page.getByRole("textbox").inputValue(),
    "SIRIUS KEEP NOTE",
  );
  assert.equal(
    await page.getByText("BONDS PRIVATE NOTE", { exact: true }).count(),
    0,
  );
  await page.goto(base + path + "?spoilers=full&act=bonds", {
    waitUntil: "networkidle",
  });
  await page.waitForFunction(
    () => document.querySelector("textarea")?.value === "BONDS PRIVATE NOTE",
  );
  await page.getByText("Начать текущий акт заново", { exact: true }).click();
  await page
    .getByRole("button", {
      name: "Удалить только выборы и заметку текущего акта",
      exact: true,
    })
    .click();
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForFunction(
    () => !document.querySelector("textarea")?.disabled,
  );
  assert.equal(await page.getByRole("textbox").inputValue(), "");
  assert.equal(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("dmr:investigation:v1:the-truman-show"))
          .acts["truman-act-sirius"].personalNote,
    ),
    "SIRIUS KEEP NOTE",
  );
  await page.goto(base + path + "?legacy=1&spoilers=full", {
    waitUntil: "networkidle",
  });
  await page
    .getByRole("button", { name: /MEMORY/ })
    .first()
    .click();
  assert.equal(
    new URL(
      await page
        .getByRole("link", { name: /Читать статью вместо/ })
        .getAttribute("href"),
      base,
    ).searchParams.get("spoilers"),
    "full",
  );
  results.push({
    consent: "passed",
    downgradePreservesHiddenNotes: "passed",
    resetAct: "passed; other act retained",
    sameTickUpdates: "channel and lens both retained",
    legacyMemoryAccess: "passed",
  });
  console.log("PASS investigation consent and downgrade");
  await context.close();
} finally {
  writeFileSync(`${out}/report.json`, JSON.stringify(results, null, 2));
  await browser.close();
}
console.log(JSON.stringify(results, null, 2));
