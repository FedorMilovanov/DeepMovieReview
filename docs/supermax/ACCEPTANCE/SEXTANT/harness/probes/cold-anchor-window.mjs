// Adapted cold-anchor measurement from candidate canonical-reader-audit; NOT the full audit.
// Usage: node cold-anchor-window.mjs <label=base> ... ; one shared browser, fresh context per case.
import { chromium } from '/tmp/arena-browser/node_modules/playwright/index.mjs';
import chromiumPackage from '/tmp/arena-browser/node_modules/@sparticuz/chromium/build/index.js';
const targets = process.argv.slice(2).map(x => { const i=x.indexOf('='); if(i<1) throw Error('Use label=base'); return {label:x.slice(0,i),base:x.slice(i+1).replace(/\/$/,'')}; });
if (!targets.length) throw Error('Supply at least one label=base');
const browser = await chromium.launch({executablePath:await chromiumPackage.executablePath(),headless:true,args:['--no-sandbox']});
const cases = [[320,568],[390,844],[430,932],[768,1024],[1280,800],[1440,900],[1920,1080]];
console.log(JSON.stringify({kind:'metadata',browser:browser.version(),target:'truman-article-camera-film',path:'/films/the-truman-show?spoilers=full',note:'Cold-anchor subcase only; 2 samples per geometry; later geometry after 1500ms, not full canonical-reader audit.'}));
try {
 for(let iteration=1;iteration<=2;iteration++) for(const delay of [300,700]) for(const [width,height] of cases) for(const {label,base} of targets) {
  const ctx=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'}); let delayedFonts=0; const errors=[];
  try {
   await ctx.route('**/*.woff2', async route => { delayedFonts++; await new Promise(r=>setTimeout(r,delay)); await route.continue(); });
   const page=await ctx.newPage(); page.on('pageerror',e=>errors.push(e.message));
   const t=Date.now(); const response=await page.goto(`${base}/films/the-truman-show?spoilers=full#truman-article-camera-film`,{waitUntil:'load',timeout:30000});
   await page.evaluate(()=>document.fonts.ready); await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   const geometry=()=>page.locator('#truman-article-camera-film').evaluate(e=>({top:e.getBoundingClientRect().top,expected:parseFloat(getComputedStyle(e).scrollMarginBlockStart)+parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)}));
   const early=await geometry(); const earlyMs=Date.now()-t; await page.waitForTimeout(1500); const later=await geometry();
   console.log(JSON.stringify({label,iteration,width,height,fontDelayMs:delay,status:response.status(),delayedFonts,earlyMs,early,later,earlyDelta:early.top-early.expected,laterDelta:later.top-later.expected,earlyPass:delayedFonts>0&&Math.abs(early.top-early.expected)<=3,laterPass:Math.abs(later.top-later.expected)<=3,errors}));
  } catch(e) {console.log(JSON.stringify({label,iteration,width,height,fontDelayMs:delay,delayedFonts,error:String(e),errors}));}
  finally {await ctx.close();}
 }
} finally { await browser.close(); }
