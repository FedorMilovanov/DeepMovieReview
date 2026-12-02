// Exact audit's first modified-link flow, followed by an explicit URL wait; no product mutation.
import {pathToFileURL} from 'node:url';
const base=process.argv[2], mod=process.env.PLAYWRIGHT_MODULE, bin=process.env.CHROME_BIN;
if(!base||!mod||!bin) throw Error('base, PLAYWRIGHT_MODULE and CHROME_BIN required');
const {chromium}=await import(pathToFileURL(mod).href);
const browser=await chromium.launch({executablePath:bin,args:['--no-sandbox','--disable-dev-shm-usage']});
console.log(JSON.stringify({kind:'metadata',browser:browser.version(),base,note:'isolated audit modified-click flow; then wait for destination URL'}));
try {for(let i=1;i<=8;i++){
  const context=await browser.newContext({viewport:{width:390,height:844},colorScheme:'dark',reducedMotion:'reduce'});const page=await context.newPage();
  try {
    await page.goto(`${base}/films/the-truman-show?spoilers=NONE`,{waitUntil:'load'});
    await page.locator('.readingOutlineTrigger').waitFor({state:'visible'});
    await page.locator('.readingOutlineTrigger').click();
    const link=page.locator('.readingOutlinePanel a[href^="#"]').first(), hash=await link.getAttribute('href');
    const [popup]=await Promise.all([context.waitForEvent('page'),link.click({modifiers:['Control']})]);
    await popup.waitForLoadState('domcontentloaded');
    const atAudit=popup.url(), original=page.url();
    await popup.waitForURL(u=>u.origin===new URL(base).origin && u.pathname==='/films/the-truman-show' && u.hash===hash,{timeout:10000});
    const final=popup.url(), target=await popup.evaluate(h=>Boolean(document.getElementById(h.slice(1))),hash);
    console.log(JSON.stringify({run:i,hash,original,atAudit,final,target}));
  }catch(error){console.log(JSON.stringify({run:i,error:String(error)}));process.exitCode=1}
  finally{await context.close()}
}}finally{await browser.close()}
