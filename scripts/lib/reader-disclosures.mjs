import assert from "node:assert/strict";

// Comparison is part of the native, initially collapsed reader apparatus.
// Exercise the reader's keyboard action before requiring visible content; never
// force open via DOM mutation or substitute hidden textContent for innerText.
export async function openReaderAppendix(page) {
  const appendix = page.locator(".filmReadingAppendix");
  assert.equal(await appendix.count(), 1, "one native reader appendix");
  if (!(await appendix.evaluate(element => element.open))) {
    await appendix.locator(":scope > summary").focus();
    await page.keyboard.press("Enter");
  }
  assert.equal(await appendix.evaluate(element => element.open), true, "appendix must open by keyboard");
}
