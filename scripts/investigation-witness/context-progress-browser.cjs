/* Positive regression witness for the scoped persistence prototype.
 * Run against an isolated server; never against a deployed environment. */
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { resolve } = require('node:path');
const { chromium } = createRequire(resolve(process.cwd(), 'package.json'))('playwright-core');
if (!process.env.CHROMIUM_PATH || !process.env.BASE_URL) throw new Error('CHROMIUM_PATH and BASE_URL required');
const url = `${process.env.BASE_URL}/films/the-truman-show/dive`;
const legacy = 'dmr:investigation:v1:the-truman-show';
const highKey = 'dmr:investigation:v2:the-truman-show:FULL';
const lowKey = 'dmr:investigation:v2:the-truman-show:NONE';
const high = 'SYNTHETIC FULL NOTE';
const low = 'SYNTHETIC NONE NOTE';
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, headless: true, args: ['--no-sandbox'] });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  async function go(query) {
    await page.goto(`${url}${query}`, {waitUntil:'domcontentloaded'});
    const t = page.locator('textarea'); await t.waitFor({state:'visible'});
    await page.waitForFunction(() => { const t = document.querySelector('textarea'); return t && !t.disabled; });
    return t;
  }
  async function persisted(key, note) {
    await page.waitForFunction(({key,note}) => JSON.parse(localStorage.getItem(key) || 'null')?.acts?.['truman-act-sirius']?.personalNote === note, {key,note});
  }
  try {
    let t = await go('?spoilers=full&act=sirius'); await t.fill(high);
    t = await go('?act=sirius'); assert.equal(await t.inputValue(), '');
    await t.fill(low); await persisted(lowKey, low);
    t = await go('?spoilers=full&act=sirius'); assert.equal(await t.inputValue(), high);
    t = await go('?act=sirius'); assert.equal(await t.inputValue(), low);
    console.log('PASS: FULL and NONE notes coexist and survive reload');
    await page.evaluate(({legacy}) => {
      localStorage.clear();
      localStorage.setItem(legacy, JSON.stringify({schemaVersion:1,filmSlug:'the-truman-show',updatedAt:'2026-01-01',acts:{'truman-act-sirius':{actId:'truman-act-sirius',actSlug:'sirius',recordedSpoilerLevel:'NONE',exploredChannelIds:[],inspectedLensKeys:[],classifiedCards:{},inspectedEvidenceIds:[],personalNote:'SYNTHETIC LEGACY',updatedAt:'2026-01-01'}}}));
    }, {legacy});
    t = await go('?act=sirius'); assert.equal(await t.inputValue(), '');
    await t.fill(low); await persisted(lowKey, low);
    t = await go('?spoilers=full&act=sirius'); assert.equal(await t.inputValue(), 'SYNTHETIC LEGACY');
    await t.fill(high); await persisted(highKey, high);
    assert.match(await page.evaluate(key => localStorage.getItem(key), legacy), /SYNTHETIC LEGACY/);
    t = await go('?act=sirius'); assert.equal(await t.inputValue(), low);
    console.log('PASS: ambiguous legacy hidden below FULL, restored at FULL, never silently deleted');
    await page.evaluate(() => localStorage.clear());
    t = await go('?spoilers=full&act=sirius');
    const second = await context.newPage();
    await second.goto(`${url}?spoilers=full&act=craft-fear`, {waitUntil:'domcontentloaded'});
    await second.waitForFunction(() => { const t = document.querySelector('textarea'); return t && !t.disabled; });
    await t.fill('SYNTHETIC FIRST TAB');
    await second.locator('textarea').fill('SYNTHETIC SECOND TAB');
    t = await go('?spoilers=full&act=sirius');
    assert.equal(await t.inputValue(), 'SYNTHETIC FIRST TAB');
    assert.equal(JSON.parse(await page.evaluate(key => localStorage.getItem(key), highKey)).acts['truman-act-craft-fear'].personalNote, 'SYNTHETIC SECOND TAB');
    await second.close();
    console.log('PASS: sequential writes from two tabs to different acts survive');
    await page.evaluate(key => localStorage.setItem(key, '{broken'), lowKey);
    t = await go('?act=sirius'); await t.fill('IN MEMORY ONLY');
    assert.equal(await page.evaluate(key => localStorage.getItem(key), lowKey), '{broken');
    assert.equal(await page.locator('[role=status]').filter({hasText:'исходные данные не перезаписаны'}).count(), 1);
    console.log('PASS: corrupt storage is not overwritten by edits');
    const denied = await browser.newContext();
    const blocked = await denied.newPage();
    await blocked.addInitScript(() => { Storage.prototype.setItem = function () { throw new Error('quota'); }; });
    await blocked.goto(`${url}?act=sirius`, {waitUntil:'domcontentloaded'});
    await blocked.waitForFunction(() => { const t = document.querySelector('textarea'); return t && !t.disabled; });
    await blocked.locator('textarea').fill('UNSAVED FIRST');
    assert.equal(await blocked.locator('[role=status]').filter({hasText:'при переходе или обновлении'}).count(), 1);
    await blocked.locator('textarea').fill('UNSAVED SECOND');
    assert.equal(await blocked.locator('textarea').inputValue(), 'UNSAVED SECOND');
    assert.equal(await blocked.locator('[role=status]').filter({hasText:'при переходе или обновлении'}).count(), 1);
    await denied.close();
    console.log('PASS: failed writes preserve subsequent in-memory editing with warning');
    await page.evaluate(() => localStorage.clear());
    t = await go('?spoilers=full&act=sirius');
    const peer = await context.newPage();
    await peer.goto(`${url}?spoilers=full&act=craft-fear`, {waitUntil:'domcontentloaded'});
    await peer.waitForFunction(() => { const t = document.querySelector('textarea'); return t && !t.disabled; });
    await page.evaluate(() => {
      const original = Storage.prototype.setItem;
      window.injectQuota = true;
      Storage.prototype.setItem = function (key, value) {
        if (window.injectQuota) throw new Error('synthetic quota');
        return original.call(this, key, value);
      };
    });
    await t.fill('UNSAVED A');
    await peer.locator('textarea').fill('PERSISTED B');
    await page.evaluate(() => { window.injectQuota = false; });
    await t.fill('UNSAVED A AFTER RECOVERY');
    const saved = JSON.parse(await page.evaluate(key => localStorage.getItem(key), highKey));
    assert.equal(saved.acts['truman-act-craft-fear']?.personalNote, 'PERSISTED B');
    assert.equal(await t.inputValue(), 'UNSAVED A AFTER RECOVERY');
    assert.equal(await page.locator('[role=status]').filter({hasText:'при переходе или обновлении'}).count(), 1);
    await peer.close();
    console.log('PASS: quota recovery cannot silently overwrite another tab; pending edit is explicitly volatile');
  } finally { await context.close(); await browser.close(); }
})().catch(e => { console.error(e); process.exitCode=1; });
