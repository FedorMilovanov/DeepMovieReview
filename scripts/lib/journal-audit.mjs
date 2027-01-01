import assert from "node:assert/strict";

// The homepage is a general journal, not the former one-film/lens dossier.
// Follow the actual keyboard path; admission must not grant plot consent.
export async function verifyJournalSelection(page, base, { hydrated = false } = {}) {
  const response = await page.goto(`${base}/`, { waitUntil: "load" });
  // Firefox revalidates a homepage the context has already visited and reports the
  // conditional 304 instead of 200. That answer still means "the copy you have is
  // current" — the reader sees the same journal — so the status is accepted and
  // the source is fetched separately, where a conditional navigation carries no
  // body. Chromium answers 200 and the source comes from the navigation itself.
  const journalStatus = response?.status() ?? 0;
  assert.ok(journalStatus === 200 || journalStatus === 304, `homepage status ${journalStatus}`);
  assert.equal(await page.locator("main h1").count(), 1);
  assert.ok(await page.locator(".observatoryPromise").isVisible(), "journal promise remains visible");
  assert.ok(await page.locator(".observatoryIntro").isVisible(), "journal introduction remains visible");
  assert.equal(await page.locator('link[rel="stylesheet"]').evaluateAll(links => links.filter(link => !link.sheet).length), 0);
  const journalSource = journalStatus === 304
    ? await (await page.request.get(`${base}/`)).text()
    : await response.text();
  assert.doesNotMatch(journalSource, /Фиджи|Сильви|Край неба и дверь|\/film-stills\//,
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
  const film = page.locator('#films a[href="/films/the-truman-show/watch"]');
  assert.ok(await film.isVisible(), "keyboard selection reveals the scene reader");
  assert.equal(await film.locator("video").count(), 2);
  const card = page.locator('#articles a[href="/films/the-truman-show"]');
  assert.ok(await card.isVisible(), "the illustrated article is available separately");
  assert.equal(await card.locator("video").count(), 0);
  await card.focus();
  await page.keyboard.press("Enter");
  await page.waitForURL(`${base}/films/the-truman-show`);
  await page.locator(".articleShell").waitFor();
  assert.equal(new URL(page.url()).search, "", "journal admission grants no spoiler consent");
  assert.equal(await page.locator(".articleSection").count(), 1, "only safe opening chapter is admitted");
  assert.equal(await page.locator("#truman-comparison").count(), 0, "ENDING comparison stays absent");
}
