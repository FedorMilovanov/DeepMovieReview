import { chromium } from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN??'/tmp/chromium',args:['--no-sandbox']});
const out=[];
for (const reducedMotion of ['no-preference','reduce']) {
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion});
 await page.goto(`${process.env.BASE_URL??'http://127.0.0.1:4200'}/films/the-truman-show?spoilers=minor`,{waitUntil:'networkidle'});
 await page.locator('.readingOutlineTrigger').focus(); await page.keyboard.press('Enter');
 await page.locator('#reading-outline-panel a[href="#truman-article-machine"]').focus();
 await page.evaluate(()=>{window.samples=[]; let start; function sample(t){if(start===undefined)start=t;let e=document.querySelector('#truman-article-machine-title');let r=e.getBoundingClientRect();window.samples.push({ms:Math.round(t-start),top:Math.round(r.top),bottom:Math.round(r.bottom),scrollY:Math.round(scrollY),active:document.activeElement===e,outline:getComputedStyle(e).outlineStyle,visible:r.top>=0&&r.bottom<=innerHeight});if(t-start<2500)requestAnimationFrame(sample)}requestAnimationFrame(sample)});
 await page.keyboard.press('Enter'); await page.waitForTimeout(2700);
 const samples=await page.evaluate(()=>window.samples);const focused=samples.find(s=>s.active);const visible=samples.find(s=>s.active&&s.visible); const selected=[0,100,300,500,700,1000,1500,2000,2500].map(t=>samples.reduce((a,c)=>Math.abs(c.ms-t)<Math.abs(a.ms-t)?c:a));
 out.push({reducedMotion,focused,visible,selected});await page.close();
}
console.log(JSON.stringify({chromium:browser.version(),out},null,2));await browser.close();
