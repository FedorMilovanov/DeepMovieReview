/* Independent synthetic-storage Chromium A/B; use isolated local servers only.
 * Requires BASE_URL, CHROMIUM_PATH, PROJECT_ROOT (for playwright-core), MODE=base|patch.
 */
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { resolve } = require('node:path');
const { chromium } = createRequire(resolve(process.env.PROJECT_ROOT, 'package.json'))('playwright-core');
const base = process.env.BASE_URL;
const mode = process.env.MODE;
if (!base || !process.env.CHROMIUM_PATH || !['base', 'patch'].includes(mode)) throw new Error('missing test configuration');
const root = `${base}/films/the-truman-show/dive`;
const legacy = 'dmr:investigation:v1:the-truman-show';
const lowKey = 'dmr:investigation:v2:the-truman-show:NONE';
const highKey = 'dmr:investigation:v2:the-truman-show:FULL';
const marker = 'SYNTHETIC FULL PRIVATE NOTE';
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, headless: true, args: ['--no-sandbox'] });
  const context = await browser.newContext({ viewport: { width: 1000, height: 900 } });
  const page = await context.newPage();
  const rows = [];
  async function go(query) {
    await page.goto(root + query, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => { const t = document.querySelector('textarea'); return t && !t.disabled; });
  }
  async function changeLevel(index) {
    const nav = page.locator('nav[aria-label="Уровень спойлеров"] a');
    const href = await nav.nth(index).getAttribute('href');
    await page.evaluate(() => { window.__sextantNavigationSentinel = 'same-document'; });
    await page.locator('details[data-investigation-settings] > summary').click();
    await nav.nth(index).click();
    await page.waitForURL(u => u.pathname + u.search === href);
    assert.equal(await page.evaluate(() => window.__sextantNavigationSentinel), 'same-document');
    await page.waitForFunction(() => { const t = document.querySelector('textarea'); return t && !t.disabled; });
    await page.waitForTimeout(100);
  }
  async function row(name, fn) { await fn(); rows.push({name, result:'PASS'}); }
  try {
    await row('SPA FULL to NONE with stored FULL note', async () => {
      await go('?spoilers=full&act=sirius');
      await page.locator('textarea').fill(marker);
      await changeLevel(0);
      assert.equal(await page.locator('textarea').inputValue(), mode === 'base' ? marker : '');
      assert.equal((await page.evaluate(() => performance.getEntriesByType('navigation'))).length, 1);
      if (mode === 'patch') {
        await page.locator('textarea').fill('SYNTHETIC NONE NOTE');
        await changeLevel(4);
        assert.equal(await page.locator('textarea').inputValue(), marker);
        await changeLevel(0);
        assert.equal(await page.locator('textarea').inputValue(), 'SYNTHETIC NONE NOTE');
      }
    });
    if (mode === 'patch') {
      await row('all five levels separate after reload', async () => {
        const levels = ['none','minor','major','ending','full'];
        await page.evaluate(() => localStorage.clear());
        for (const level of levels) {
          await go(`?act=sirius${level === 'none' ? '' : `&spoilers=${level}`}`);
          await page.locator('textarea').fill(`SYNTHETIC ${level}`);
        }
        for (const level of levels) {
          await go(`?act=sirius${level === 'none' ? '' : `&spoilers=${level}`}`);
          assert.equal(await page.locator('textarea').inputValue(), `SYNTHETIC ${level}`);
        }
      });
      await row('legacy hidden below FULL and preserved after FULL edit', async () => {
        await page.evaluate(({legacy}) => {
          localStorage.clear();
          localStorage.setItem(legacy, JSON.stringify({schemaVersion:1,filmSlug:'the-truman-show',updatedAt:'2026-01-01',acts:{'truman-act-sirius':{actId:'truman-act-sirius',actSlug:'sirius',recordedSpoilerLevel:'NONE',exploredChannelIds:[],inspectedLensKeys:[],classifiedCards:{},inspectedEvidenceIds:[],personalNote:'SYNTHETIC AMBIGUOUS LEGACY',updatedAt:'2026-01-01'}}}));
        }, {legacy});
        const before = await page.evaluate(k => localStorage.getItem(k), legacy);
        await go('?act=sirius'); assert.equal(await page.locator('textarea').inputValue(), '');
        await changeLevel(4); assert.equal(await page.locator('textarea').inputValue(), 'SYNTHETIC AMBIGUOUS LEGACY');
        await page.locator('textarea').fill('SYNTHETIC FULL EDIT');
        assert.equal(await page.evaluate(k => localStorage.getItem(k), legacy), before);
        await changeLevel(0); assert.equal(await page.locator('textarea').inputValue(), '');
      });
      await row('corrupt NONE is never overwritten; FULL remains editable', async () => {
        await page.evaluate(({lowKey}) => {localStorage.clear();localStorage.setItem(lowKey, '{broken')}, {lowKey});
        await go('?act=sirius'); await page.locator('textarea').fill('MEMORY ONLY');
        assert.equal(await page.evaluate(k => localStorage.getItem(k), lowKey), '{broken');
        assert.match((await page.locator('[role=status]').allTextContents()).join(' '), /исходные данные не перезаписаны/);
        await changeLevel(4); await page.locator('textarea').fill('SYNTHETIC HEALTHY FULL');
        assert.match(await page.evaluate(k => localStorage.getItem(k), highKey), /SYNTHETIC HEALTHY FULL/);
        assert.equal(await page.evaluate(k => localStorage.getItem(k), lowKey), '{broken');
      });
      await row('failed FULL write then SPA NONE update cannot import note', async () => {
        await page.evaluate(() => localStorage.clear()); await go('?spoilers=full&act=sirius');
        await page.evaluate(() => {window.__testSetItem = Storage.prototype.setItem; Storage.prototype.setItem = function(){throw new DOMException('synthetic quota','QuotaExceededError')};});
        await page.locator('textarea').fill(marker);
        assert.match((await page.locator('[role=status]').allTextContents()).join(' '), /Не удалось сохранить/);
        await page.evaluate(() => {Storage.prototype.setItem = window.__testSetItem});
        await changeLevel(0); assert.equal(await page.locator('textarea').inputValue(), '');
        await page.locator('input[type=radio]').first().check();
        assert.equal(await page.locator('textarea').inputValue(), '');
        assert.doesNotMatch(await page.evaluate(k => localStorage.getItem(k), lowKey), /SYNTHETIC FULL PRIVATE NOTE/);
      });
      await row('delete-all removes five levels and legacy but not unrelated key', async () => {
        await page.evaluate(({legacy}) => {for(const l of ['NONE','MINOR','MAJOR','ENDING','FULL'])localStorage.setItem(`dmr:investigation:v2:the-truman-show:${l}`, '{}');localStorage.setItem(legacy,'legacy');localStorage.setItem('synthetic-unrelated','keep');}, {legacy});
        await go('?act=sirius');
        await page.getByText('Удалить локальный прогресс', {exact:true}).click();
        await page.getByRole('button',{name:'Удалить все мои выборы и заметки этого фильма'}).click();
        const values = await page.evaluate(() => Object.fromEntries(Object.entries(localStorage)));
        assert.equal(values['synthetic-unrelated'], 'keep');
        assert.equal(Object.keys(values).filter(k => k.startsWith('dmr:investigation:')).length, 0);
      });
    }
    console.log(JSON.stringify({mode, browser: browser.version(), rows}, null, 2));
  } finally { await context.close(); await browser.close(); }
})().catch(error => {console.error(error);process.exitCode=1});
