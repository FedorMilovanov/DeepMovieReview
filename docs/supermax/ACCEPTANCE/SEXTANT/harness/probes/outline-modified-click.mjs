// Native Ctrl-click on projected outline links; early vs settled new-tab URL.
// Usage: node outline-modified-click.mjs <base-url> <label>
import { chromium } from '/tmp/arena-browser/node_modules/playwright/index.mjs';
import chromiumPackage from '/tmp/arena-browser/node_modules/@sparticuz/chromium/build/index.js';
const [base,label]=process.argv.slice(2); if(!base||!label) throw Error('Usage: node outline-modified-click.mjs <base-url> <label>');
const browser=await chromium.launch({executablePath:await chromiumPackage.executablePath(),headless:true,args:['--no-sandbox']});
console.log(JSON.stringify({label,browser:browser.version(),route:'/films/the-truman-show',note:'Chromium Ctrl-click only; early state versus 3s settled; no physical device'}));
try {
 for(const [width,height] of [[390,844],[1440,900]]) for(const level of ['NONE','FULL']) for(let repeat=1;repeat<=2;repeat++) {
  const context=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'}); const errors=[];
  try {
   const page=await context.newPage(); page.on('pageerror',e=>errors.push(`original: ${e.message}`));
   const response=await page.goto(`${base}/films/the-truman-show?spoilers=${level}`,{waitUntil:'load'});
   await page.locator('.readingOutlineTrigger').waitFor({state:'visible'});
   await page.locator('.readingOutlineTrigger').click();
   const link=page.locator('.readingOutlinePanel a[href^="#"]').first();
   const href=await link.getAttribute('href'); const linkUrl=await link.evaluate(e=>e.href); const originalBefore=page.url();
   const [newPage]=await Promise.all([context.waitForEvent('page',{timeout:10000}),link.click({modifiers:['Control']})]);
   newPage.on('pageerror',e=>errors.push(`new: ${e.message}`));
   const createdUrl=newPage.url();
   await newPage.waitForLoadState('domcontentloaded',{timeout:15000});
   const earlyUrl=newPage.url();
   // Wait for the intended destination, not domcontentloaded on initial about:blank.
   await newPage.waitForURL(linkUrl, {waitUntil:'domcontentloaded',timeout:15000});
   const navigatedUrl=newPage.url();
   await newPage.waitForTimeout(3000);
   const final=await newPage.evaluate(id=>{let e=document.getElementById(id);return {url:location.href,hash:location.hash,readyState:document.readyState,targetExists:!!e,targetTop:e?.getBoundingClientRect().top??null,scrollY};},href.slice(1));
   console.log(JSON.stringify({label,width,height,level,repeat,status:response.status(),href,linkUrl,originalBefore,originalAfter:page.url(),createdUrl,earlyUrl,navigatedUrl,final,errors}));
  } catch(e){ console.log(JSON.stringify({label,width,height,level,repeat,error:String(e),errors})); }
  finally {await context.close();}
 }
} finally {await browser.close();}
