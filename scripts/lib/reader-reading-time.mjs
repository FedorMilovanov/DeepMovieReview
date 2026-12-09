import assert from "node:assert/strict";

export const readerConsentLevels = ["NONE", "MINOR", "MAJOR", "ENDING", "FULL"];

// Browser evidence verifies dynamic projection, not a second implementation of
// the article model's 150-word/minute prose counter. Domain tests own that math.
export function validateProjectedReadingTimes(samples) {
  assert.deepEqual(samples.map(sample => sample.level), readerConsentLevels, "all five consent projections must be measured");
  let previousMinutes = 0, previousSections = 0;
  for (const { level, byline, sections, readingNote } of samples) {
    const match = /≈\s*(\d+)\s+мин\s+(открытого текста|чтения)/i.exec(byline);
    assert.ok(match, `${level}: visible byline must declare the projected reading time`);
    const minutes = Number(match[1]);
    assert.ok(Number.isSafeInteger(minutes) && minutes > previousMinutes,
      `${level}: reading time must grow as additional chapters are admitted`);
    assert.ok(Number.isSafeInteger(sections) && sections > previousSections,
      `${level}: additional consent must admit more chapters`);
    if (level === "FULL") {
      assert.equal(match[2].toLocaleLowerCase("ru-RU"), "чтения", "complete text must not be labelled as a partial reading");
      assert.match(readingNote, /весь текст.*финал/i);
    } else {
      assert.equal(match[2].toLocaleLowerCase("ru-RU"), "открытого текста", "partial projection must not advertise full-text duration");
      assert.doesNotMatch(readingNote, /открыт весь текст/i);
    }
    previousMinutes = minutes;
    previousSections = sections;
  }
  return samples;
}

export async function verifyProjectedReadingTime(page, base) {
  const samples = [];
  for (const level of readerConsentLevels) {
    // Keep legacy redirect coverage: it must arrive at the same projection.
    const response = await page.goto(`${base}/films/the-truman-show/article?spoilers=${level}`, { waitUntil: "load" });
    assert.equal(response?.status(), 200);
    samples.push({ level, byline: await page.locator(".articleByline").innerText(),
      sections: await page.locator(".articleSection").count(), readingNote: await page.locator(".articleReadingNote").innerText() });
  }
  return validateProjectedReadingTimes(samples);
}
