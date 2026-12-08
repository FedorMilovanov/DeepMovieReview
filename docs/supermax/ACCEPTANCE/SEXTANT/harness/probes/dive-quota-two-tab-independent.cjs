/* Isolated synthetic two-tab failure/recovery A/B, not a CAS/concurrency proof.
 * BASE_URL, CHROMIUM_PATH, PROJECT_ROOT, MODE=old|revised, OUTPUT_FILE required. */
const assert = require('node:assert/strict');
const {createRequire} = require('node:module');
const {resolve} = require('node:path');
const {writeFileSync} = require('node:fs');
const {chromium} = createRequire(resolve(process.env.PROJECT_ROOT,'package.json'))('playwright-core');
const {BASE_URL,CHROMIUM_PATH,MODE,OUTPUT_FILE} = process.env;
if (!BASE_URL || !CHROMIUM_PATH || !OUTPUT_FILE || !['old','revised'].includes(MODE)) throw new Error('missing configuration');
const key='dmr:investigation:v2:the-truman-show:FULL';
const root=BASE_URL+'/films/the-truman-show/dive?spoilers=full&act=';
(async()=>{
 const browser=await chromium.launch({executablePath:CHROMIUM_PATH,headless:true,args:['--no-sandbox']});
 const context=await browser.newContext();
 try {
  const a=await context.newPage(), b=await context.newPage();
  async function go(p,act){await p.goto(root+act,{waitUntil:'networkidle'});await p.waitForFunction(()=>{const t=document.querySelector('textarea');return t&&!t.disabled});}
  await go(a,'sirius');await go(b,'craft-fear');
  await a.evaluate(()=>{const real=Storage.prototype.setItem;window.__quota=true;Storage.prototype.setItem=function(k,v){if(window.__quota)throw new DOMException('synthetic quota','QuotaExceededError');return real.call(this,k,v)}});
  await a.locator('textarea').fill('SYNTHETIC A UNSAVED');
  await b.locator('textarea').fill('SYNTHETIC B SUCCESS');
  const before=JSON.parse(await b.evaluate(k=>localStorage.getItem(k),key));
  assert.equal(before.acts['truman-act-craft-fear'].personalNote,'SYNTHETIC B SUCCESS');
  await a.evaluate(()=>window.__quota=false);
  await a.locator('textarea').fill('SYNTHETIC A RETRY');
  const after=JSON.parse(await a.evaluate(k=>localStorage.getItem(k),key));
  const retained=after.acts['truman-act-craft-fear']?.personalNote??null;
  assert.equal(retained,MODE==='old'?null:'SYNTHETIC B SUCCESS');
  assert.equal(await a.locator('textarea').inputValue(),'SYNTHETIC A RETRY');
  const statuses=await a.locator('[role=status]').allTextContents();
  if(MODE==='revised'){
   assert.ok(statuses.some(x=>x.includes('при переходе или обновлении')));
   await a.reload({waitUntil:'networkidle'});await a.waitForFunction(()=>{const t=document.querySelector('textarea');return t&&!t.disabled});
   assert.equal(await a.locator('textarea').inputValue(),'');
   await a.locator('textarea').fill('SYNTHETIC A FRESH');
   const recovered=JSON.parse(await a.evaluate(k=>localStorage.getItem(k),key));
   assert.equal(recovered.acts['truman-act-sirius'].personalNote,'SYNTHETIC A FRESH');
   assert.equal(recovered.acts['truman-act-craft-fear'].personalNote,'SYNTHETIC B SUCCESS');
  }
  const result={mode:MODE,browser:browser.version(),before,after,bRetained:retained,statuses,revisedReloadAndFreshSave:MODE==='revised'?'pass':'not-run'};
  writeFileSync(OUTPUT_FILE,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({mode:MODE,bRetained:retained,statuses,revisedReloadAndFreshSave:result.revisedReloadAndFreshSave},null,2));
 } finally {await context.close();await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
