/* Browser counterexample for #160 34daf42. Run from an installed checkout of
 * that SHA against its already-running production server:
 * CHROMIUM_PATH=/path/to/chromium BASE_URL=http://127.0.0.1:3100 \
 *   node /path/to/spoiler-progress-browser.cjs
 * Uses synthetic notes and isolated browser contexts. No production data. */
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { resolve } = require('node:path');
const requireFromCheckout = createRequire(resolve(process.cwd(), 'package.json'));
const { chromium } = requireFromCheckout('playwright-core');
const browserPath = process.env.CHROMIUM_PATH;
const base = process.env.BASE_URL;
if (!browserPath || !base) throw new Error('CHROMIUM_PATH and BASE_URL are required');
const route = `${base}/films/the-truman-show/dive`;
const key = 'dmr:investigation:v1:the-truman-show';
const synthetic = 'SYNTHETIC FULL NOTE';

(async () => {
  const browser = await chromium.launch({ executablePath: browserPath, headless: true, args: ['--no-sandbox'] });
  async function ready(page, query) {
    await page.goto(`${route}${query}`, { waitUntil: 'domcontentloaded' });
    const field = page.locator('textarea');
    await field.waitFor({ state: 'visible' });
    await page.waitForFunction(() => { const t = document.querySelector('textarea'); return t && !t.disabled; });
    return field;
  }
  async function persisted(page, note) {
    await page.waitForFunction(({ key, note }) => {
      const saved = JSON.parse(localStorage.getItem(key) || 'null');
      return saved?.acts?.['truman-act-sirius']?.personalNote === note;
    }, { key, note });
  }
  try {
    // Positive control: same-level state is retained after reload.
    let context = await browser.newContext();
    let page = await context.newPage();
    let field = await ready(page, '?act=sirius');
    await field.fill('SYNTHETIC NONE NOTE');
    await persisted(page, 'SYNTHETIC NONE NOTE');
    field = await ready(page, '?act=sirius');
    assert.equal(await field.inputValue(), 'SYNTHETIC NONE NOTE');
    console.log('PASS: NONE note survives same-level reload');
    await context.close();

    // Actual UI write at FULL on the early act, then return to NONE.
    context = await browser.newContext(); page = await context.newPage();
    field = await ready(page, '?spoilers=full&act=sirius');
    await field.fill(synthetic); await persisted(page, synthetic);
    let record = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).acts['truman-act-sirius'], key);
    assert.equal(record.recordedSpoilerLevel, 'NONE');
    const response = await page.request.get(`${route}?act=sirius`);
    assert.equal(response.status(), 200);
    assert.ok(!(await response.text()).includes(synthetic), 'synthetic local note unexpectedly present in SSR');
    field = await ready(page, '?act=sirius');
    assert.equal(await field.inputValue(), synthetic);
    console.log('OBSERVED DEFECT: FULL-authored note is shown at NONE (stored tier NONE)');
    await context.close();

    // Independent control: a correctly tagged FULL record is initially hidden,
    // but editing NONE replaces it and promotes the new record to NONE.
    context = await browser.newContext(); page = await context.newPage();
    await ready(page, '?act=sirius');
    await page.evaluate(({key, synthetic}) => localStorage.setItem(key, JSON.stringify({
      schemaVersion: 1, filmSlug: 'the-truman-show', lastActSlug: 'sirius', updatedAt: '2026-01-01T00:00:00Z',
      acts: { 'truman-act-sirius': {actId:'truman-act-sirius', actSlug:'sirius', recordedSpoilerLevel:'FULL',
        exploredChannelIds:[], inspectedLensKeys:[], classifiedCards:{}, inspectedEvidenceIds:[],
        personalNote:synthetic, updatedAt:'2026-01-01T00:00:00Z'} }
    })), { key, synthetic });
    field = await ready(page, '?act=sirius');
    assert.equal(await field.inputValue(), '');
    field = await ready(page, '?spoilers=full&act=sirius');
    assert.equal(await field.inputValue(), synthetic);
    field = await ready(page, '?act=sirius');
    await field.fill('SYNTHETIC REPLACEMENT'); await persisted(page, 'SYNTHETIC REPLACEMENT');
    record = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).acts['truman-act-sirius'], key);
    assert.equal(record.recordedSpoilerLevel, 'NONE');
    field = await ready(page, '?spoilers=full&act=sirius');
    assert.equal(await field.inputValue(), 'SYNTHETIC REPLACEMENT');
    console.log('OBSERVED DEFECT: NONE edit overwrites previously hidden FULL note');
    await context.close();
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
