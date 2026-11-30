import assert from "node:assert/strict";

// The homepage is a general journal, not the former one-film/lens dossier.
// Follow the actual keyboard path; admission must not grant plot consent.
export async function verifyJournalSelection(page, base, { hydrated = false } = {}) {
  const response = await page.goto(`${base}/`, { waitUntil: "load" });
  assert.equal(response?.status(), 200);
  assert.equal(await page.locator("main h1").count(), 1);
  assert.ok(await page.locator(".observatoryPromise").isVisible(), "journal promise remains visible");
  assert.ok(await page.locator(".observatoryIntro").isVisible(), "journal introduction remains visible");
  assert.equal(await page.locator('link[rel="stylesheet"]').evaluateAll(links => links.filter(link => !link.sheet).length), 0);
  assert.doesNotMatch(await response.text(), /Фиджи|Сильви|Край неба и дверь|\/film-stills\//,
    "journal HTML/RSC must not expose later plot or standalone film frames");
  assert.equal(await page.locator(".lensEvidenceFigure,.articleSection").count(), 0, "journal is not a film dossier");
  assert.match(await page.locator(".siteFooter .footerMeta").innerText(), /Опубликовано:\s*\d+\s+разбор/);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "journal reflow");
  if (hydrated) await page.waitForFunction(() => history.state?.__NA === true);
  const choose = page.getByRole("link", { name: /Выбрать фильм/ });
  assert.equal(await choose.getAttribute("href"), "#films");
  await choose.focus();
  await page.keyboard.press("Enter");
  await page.waitForURL(`${base}/#films`);
  if (hydrated) await page.waitForFunction(() => document.activeElement?.id === "films");
  const card = page.locator('#films a[href="/films/the-truman-show"]');
  assert.ok(await card.isVisible(), "keyboard selection reveals the published film");
  await card.focus();
  await page.keyboard.press("Enter");
  await page.waitForURL(`${base}/films/the-truman-show`);
  await page.locator(".articleShell").waitFor();
  assert.equal(new URL(page.url()).search, "", "journal admission grants no spoiler consent");
  assert.equal(await page.locator(".articleSection").count(), 1, "only safe opening chapter is admitted");
  assert.equal(await page.locator("#truman-comparison").count(), 0, "ENDING comparison stays absent");
}
