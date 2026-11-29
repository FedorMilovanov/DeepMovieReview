import assert from 'node:assert/strict';
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { resolve, join } from 'node:path';
const executablePath = process.env.CHROME_BIN;
if (!executablePath) throw new Error('Set CHROME_BIN to an installed Chromium/Chrome executable.');
const baseUrl = process.env.BASE_URL ?? 'http://127.0.0.1:3000';
const outDir = resolve(process.env.DOSSIER_AUDIT_DIR ?? 'browser-audit/dossier');
const browser = await chromium.launch({executablePath, args: ['--no-sandbox', '--disable-dev-shm-usage'], headless: true});
mkdirSync(outDir, {recursive:true});
const results=[];
try {
 for (const width of [320,390,768,1024,1440]) {
  const page = await browser.newPage({viewport:{width,height:1000},deviceScaleFactor:1,reducedMotion:'reduce'});
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto(`${baseUrl}/films/the-truman-show`,{waitUntil:'networkidle'});
  await page.evaluate(()=>document.fonts.ready);
  assert.equal(await page.locator('h1').textContent(),'Шоу Трумана');
  const dimensions=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:innerWidth}));
  assert.ok(dimensions.scroll<=width,`${width}: horizontal overflow ${dimensions.scroll}`);
  assert.equal(await page.locator('#film-inquiry input[type="radio"]').count(),6);
  await page.locator('#film-inquiry label').filter({hasText:'Мастерство'}).click();
  assert.ok(await page.locator('#film-inquiry [data-lens="craft"]').isVisible());
  assert.equal(await page.locator('#film-inquiry [data-lens="story"]').isVisible(),false);
  await page.locator('#film-inquiry [data-lens="craft"] a').first().click();
  assert.equal(await page.locator('#film-inquiry details').getAttribute('open'),'');
  assert.ok(await page.locator('[id*="-proof-truman-ev-light"]').first().isVisible());
  await page.locator('#film-inquiry details summary').click();
  await page.locator('#film-inquiry label').filter({hasText:'История',exact:false}).first().click();
  await page.locator('#film-investigations summary').first().click();
  const note=page.locator('#film-investigations textarea').first();
  await note.fill('Моя версия. Нужен контраргумент.');
  await page.locator('#film-investigations input[type="checkbox"]').first().check();
  await page.waitForFunction(()=>document.querySelector('#film-investigations [role="status"]').textContent.includes('1 из 3'));
  assert.match(await page.locator('#film-investigations [role="status"]').first().innerText(),/1 из 3/);
  await page.locator('#film-investigations button').first().click();
  await page.waitForFunction(()=>document.querySelector('#film-investigations textarea').value==='');
  assert.equal(await note.inputValue(),'');
  await page.locator('#film-investigations summary').first().click();
  await page.addScriptTag({content:readFileSync('node_modules/axe-core/axe.min.js','utf8')});
  const axe=await page.evaluate(async()=>{const r=await axe.run(document.querySelector('main'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}}); return r.violations.map(v=>({id:v.id,impact:v.impact,description:v.description,nodes:v.nodes.map(n=>n.target)}));});
  if(width===1440 || width===390) {
   await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
   await page.screenshot({path:join(outDir, `film-${width===1440?'desktop':'mobile'}.png`)});
   const bounds=await page.locator('#film-inquiry').boundingBox();
   if (bounds) await page.screenshot({path:join(outDir, `scene-investigation-${width===1440?'desktop':'mobile'}.png`), fullPage:true, clip:bounds});
  }
  if (width === 390) {
    await page.locator('#film-inquiry input[type="radio"]').first().focus();
    await page.keyboard.press('ArrowRight');
    assert.ok(await page.locator('#film-inquiry [data-lens="people"]').isVisible(), 'native keyboard lens navigation');
    await page.locator('#film-investigations summary').first().click();
    await note.fill('Temporary private hypothesis');
    await Promise.all([
      page.waitForURL((url) => url.searchParams.get('spoilers') === 'full'),
      page.getByRole('link', { name: 'Полный разбор', exact: true }).click(),
    ]);
    await page.locator('#film-investigations summary').first().click();
    assert.equal(await page.locator('#film-investigations textarea').first().inputValue(), '', 'notes reset across spoiler boundary');
    assert.ok(await page.locator('#evidence-truman-ev-exit').count(), 'ending is available at FULL');
    const duplicateIds = await page.evaluate(() => {
      const ids = [...document.querySelectorAll('[id]')].map((element) => element.id);
      return ids.filter((id, index) => ids.indexOf(id) !== index);
    });
    assert.deepEqual(duplicateIds, [], 'unique targets at FULL');
    await Promise.all([
      page.waitForURL((url) => !url.searchParams.has('spoilers')),
      page.getByRole('link', { name: 'Без спойлеров', exact: true }).click(),
    ]);
    assert.equal(await page.locator('#evidence-truman-ev-exit').count(), 0, 'ending removed at NONE');
  }
  results.push({width,dimensions,errors,axe});
  await page.close();
 }
 const nojs=await browser.newContext({javaScriptEnabled:false,viewport:{width:390,height:900}});
 const page=await nojs.newPage();
 await page.goto(`${baseUrl}/films/the-truman-show`,{waitUntil:'networkidle'});
 assert.ok(await page.locator('h1').isVisible());
 await page.locator('#film-inquiry label').filter({hasText:'Мастерство'}).click();
 assert.ok(await page.locator('#film-inquiry [data-lens="craft"]').isVisible());
 results.push({noJavaScript:'native lenses and film title work'});
 console.log(JSON.stringify(results,null,2));
 writeFileSync(join(outDir,'report.json'),JSON.stringify(results,null,2));
 assert.ok(results.every(r=> !r.errors?.length),'page errors');
 assert.ok(results.every(r=> !r.axe?.length),'axe violations');
} finally { await browser.close(); }
