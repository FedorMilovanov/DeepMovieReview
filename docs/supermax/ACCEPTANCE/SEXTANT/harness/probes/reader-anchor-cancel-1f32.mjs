// Exact-head browser probe: real wheel while fonts are blocked or after release.
// Run with NODE_PATH-equivalent dynamic module URL, BASE, OUTPUT; no product injection.
import { chromium } from '/tmp/sextant60/site/node_modules/playwright-core/index.mjs';
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const base = process.env.BASE || 'http://127.0.0.1:4165';
const out = process.env.OUTPUT || '/tmp/sextant60/cancel.json';
const results = [], errors = [];
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || '/tmp/chromium', args: ['--no-sandbox'] });
try {
  for (const width of [768,1280]) for (const phase of ['font-blocked','after-fonts']) for (let round=1; round<=3; round++) {
    const context = await browser.newContext({ viewport:{width,height:900}, reducedMotion:'reduce' });
    let release; const gate = new Promise(resolve => {release=resolve}); let delayed=0;
    await context.route('**/*.woff2', async route => { delayed++; await gate; try { await route.continue(); } catch {} });
    await context.addInitScript(() => {
      window.__landCalls=[];
      const original=Element.prototype.scrollIntoView;
      Element.prototype.scrollIntoView=function(...args){window.__landCalls.push({id:this.id,now:performance.now(),top:this.getBoundingClientRect().top});return original.apply(this,args)};
      window.__wheelEvents=[];
      window.addEventListener('wheel',e=>window.__wheelEvents.push({now:performance.now(),trusted:e.isTrusted,deltaY:e.deltaY,y:scrollY}),{capture:true,passive:true});
    });
    const page=await context.newPage(); const pageErrors=[]; page.on('pageerror',e=>pageErrors.push(e.message));
    try {
      const resp=await page.goto(`${base}/films/the-truman-show?spoilers=full#truman-article-camera-film`,{waitUntil:'domcontentloaded'});
      assert.equal(resp.status(),200);
      await page.waitForFunction(() => document.documentElement.style.scrollBehavior==='auto',null,{timeout:20000});
      await page.waitForFunction(() => document.fonts.status==='loading',null,{timeout:10000});
      assert.ok(delayed>0);
      if(phase==='after-fonts') {release(); await page.evaluate(()=>document.fonts.ready); await page.waitForTimeout(350);}
      await page.mouse.move(Math.floor(width/2),Math.floor(900/2));
      const before=await page.evaluate(()=>({y:scrollY,fonts:document.fonts.status,behavior:document.documentElement.style.scrollBehavior,calls:window.__landCalls.length}));
      await page.mouse.wheel(0,550); await page.waitForTimeout(300);
      const afterWheel=await page.evaluate(()=>({y:scrollY,events:window.__wheelEvents,calls:window.__landCalls}));
      assert.ok(afterWheel.events.some(e=>e.trusted && e.deltaY===550),'trusted wheel not observed');
      const wheelTime=afterWheel.events.at(-1).now;
      if(phase==='font-blocked') release();
      await page.evaluate(()=>document.fonts.ready); await page.waitForTimeout(3200);
      const final=await page.evaluate(()=>({y:scrollY,fonts:document.fonts.status,behavior:document.documentElement.style.scrollBehavior,calls:window.__landCalls,top:document.getElementById('truman-article-camera-film').getBoundingClientRect().top}));
      const postWheel=final.calls.filter(c=>c.now>wheelTime);
      results.push({width,phase,round,delayed,before,afterWheel,final,postWheel,pageErrors});
      assert.equal(postWheel.length,0,'scrollIntoView called after input');
      assert.ok(Math.abs(afterWheel.y-before.y)>20,'wheel did not move document');
      assert.equal(final.behavior,'','scrollBehavior not restored');
      assert.deepEqual(pageErrors,[]);
    } catch(e){errors.push({width,phase,round,error:e.stack});} finally {release(); await context.close();}
  }
} finally {await browser.close(); await writeFile(out,JSON.stringify({base,results,errors},null,2));}
console.log(JSON.stringify({cases:results.length,errors},null,2)); if(errors.length) process.exitCode=1;
