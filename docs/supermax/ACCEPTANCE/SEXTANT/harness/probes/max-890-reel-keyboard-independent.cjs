// Exact preview-ON server at :3216; NODE_PATH includes playwright and @sparticuz/chromium.
const {chromium:pw}=require('playwright');
const chromium=require('@sparticuz/chromium').default;
const assert=require('node:assert/strict');
(async()=>{
  const rows=[];let version;
  for(const width of [390,1440])for(let run=1;run<=3;run++){
    const browser=await pw.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});version=browser.version();
    const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
    await page.goto('http://127.0.0.1:3216/',{waitUntil:'networkidle'});
    await page.locator('.coverReelCard').nth(1).waitFor();
    await page.waitForFunction(()=>document.querySelector('[aria-label="Следующая обложка"]')?.disabled===false);
    const initial=await page.evaluate(()=>{const t=document.querySelector('.coverReelTrack'),n=document.querySelector('[aria-label="Следующая обложка"]'),p=document.querySelector('[aria-label="Предыдущая обложка"]');return {cards:t.querySelectorAll('li').length,clientWidth:t.clientWidth,scrollWidth:t.scrollWidth,scrollLeft:t.scrollLeft,nextTabIndex:n.tabIndex,nextDisabled:n.disabled,previousTabIndex:p.tabIndex,trackTabIndex:t.tabIndex};});
    assert.equal(initial.cards,2);assert.ok(initial.scrollWidth>initial.clientWidth+4);assert.equal(initial.nextDisabled,false);assert.equal(initial.nextTabIndex,-1);
    const trace=[];
    for(let i=0;i<30;i++){await page.keyboard.press('Tab');const a=await page.evaluate(()=>{const e=document.activeElement;return {tag:e.tagName,cls:typeof e.className==='string'?e.className:'',label:e.getAttribute('aria-label')};});trace.push(a);if(a.tag==='BODY')break;}
    assert.ok(trace.some(e=>e.cls.includes('coverReelLink')));assert.ok(!trace.some(e=>e.label==='Следующая обложка'||e.label==='Предыдущая обложка'));assert.equal(trace.at(-1).tag,'BODY');
    // A separate fresh page prevents focus or scroll from the tab traversal influencing this control.
    await page.goto('http://127.0.0.1:3216/',{waitUntil:'networkidle'});await page.locator('.coverReelCard').nth(1).waitFor();await page.waitForFunction(()=>document.querySelector('[aria-label="Следующая обложка"]')?.disabled===false);
    for(let i=0;i<20;i++){await page.keyboard.press('Tab');if(await page.evaluate(()=>document.activeElement.matches('.coverReelLink')))break;}
    assert.equal(await page.evaluate(()=>document.activeElement.matches('.coverReelLink')),true);
    await page.keyboard.press('ArrowRight');await page.waitForFunction(()=>document.querySelector('.coverReelTrack').scrollLeft>0);await page.waitForTimeout(400);
    const afterArrow=await page.evaluate(()=>({scrollLeft:document.querySelector('.coverReelTrack').scrollLeft,focusClass:document.activeElement.className}));assert.ok(afterArrow.scrollLeft>0);assert.ok(afterArrow.focusClass.includes('coverReelLink'));
    await page.keyboard.press('ArrowLeft');await page.waitForFunction(()=>document.querySelector('.coverReelTrack').scrollLeft===0);
    // Mutation control ONLY: promote the actual buttons to tab order, then use Space on the real handler.
    await page.goto('http://127.0.0.1:3216/',{waitUntil:'networkidle'});await page.locator('.coverReelCard').nth(1).waitFor();await page.waitForFunction(()=>document.querySelector('[aria-label="Следующая обложка"]')?.disabled===false);
    await page.evaluate(()=>document.querySelectorAll('.coverReelNav button').forEach(b=>b.tabIndex=0));
    let landed=false;for(let i=0;i<20;i++){await page.keyboard.press('Tab');if(await page.evaluate(()=>document.activeElement.getAttribute('aria-label')==='Следующая обложка')){landed=true;break;}}
    assert.equal(landed,true);await page.keyboard.press('Space');await page.waitForFunction(()=>document.querySelector('.coverReelTrack').scrollLeft>0);await page.waitForTimeout(400);
    const mutation=await page.evaluate(()=>({scrollLeft:document.querySelector('.coverReelTrack').scrollLeft,previousDisabled:document.querySelector('[aria-label="Предыдущая обложка"]').disabled,nextDisabled:document.querySelector('[aria-label="Следующая обложка"]').disabled}));assert.ok(mutation.scrollLeft>0);assert.equal(mutation.previousDisabled,false);
    rows.push({width,run,initial,naturalTabTrace:trace,keyboardArrowRight:afterArrow,keyboardArrowLeftReturned:true,mutatedTabIndexControl:{landed,space:mutation}});await browser.close();
  }
  console.log(JSON.stringify({browser:version,scope:'exact 890, runtime preview ON, Chromium headless reduced motion; mutation control is not a product fix; no AT/native',rows},null,2));
})().catch(e=>{console.error(e);process.exit(1)});
