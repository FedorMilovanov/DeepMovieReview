// Physical safe-area geometry and keyboard outline checks; RTL is simulated via document dir.
// BROWSER_DIR=<prefix> node safearea-matrix.mjs <base> <label>
import fs from 'node:fs/promises';import path from 'node:path';import {pathToFileURL}from'node:url';
const [input,label]=process.argv.slice(2),root=process.env.BROWSER_DIR;if(!input||!label||!root)throw Error('BROWSER_DIR, base and label required');const base=input.replace(/\/$/,'');const pkg=path.join(root,'node_modules');
const {chromium}=await import(pathToFileURL(path.join(pkg,'playwright-core/index.mjs')).href);const {default:C}=await import(pathToFileURL(path.join(pkg,'@sparticuz/chromium/build/index.js')).href);const browser=await chromium.launch({executablePath:await C.executablePath(),headless:true,args:['--no-sandbox']});
let cases=[
 {name:'landscape',viewport:{width:844,height:390},insets:{top:24,left:44,right:20,bottom:21}},
 {name:'portrait',viewport:{width:390,height:844},insets:{top:44,left:20,right:0,bottom:34}},
 {name:'landscape-zero',viewport:{width:844,height:390},insets:{top:0,left:0,right:0,bottom:0}},
 {name:'narrow-both',viewport:{width:320,height:568},insets:{top:24,left:36,right:28,bottom:24}},
 {name:'break-720',viewport:{width:720,height:720},insets:{top:20,left:30,right:45,bottom:20}},
 {name:'break-721',viewport:{width:721,height:720},insets:{top:20,left:30,right:45,bottom:20}},
 {name:'desktop-asymmetric',viewport:{width:1440,height:900},insets:{top:20,left:80,right:60,bottom:20}},
];
if(process.env.CASES){const names=new Set(process.env.CASES.split(','));cases=cases.filter(x=>names.has(x.name));if(cases.length!==names.size)throw Error('unknown CASES');}
const shots=process.env.SHOT_DIR;if(shots)await fs.mkdir(shots,{recursive:true});
console.log(JSON.stringify({kind:'metadata',label,browser:browser.version(),path:'/films/the-truman-show/article?spoilers=full',note:'CDP safe-area emulation, not a physical device. RTL is document direction injection, not a translated or supported RTL product.'}));
try{for(const tc of cases)for(const direction of ['ltr','rtl']){
 const ctx=await browser.newContext({viewport:tc.viewport,reducedMotion:'reduce'}),errors=[];
 try{const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));const cdp=await ctx.newCDPSession(page);await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:tc.insets});const res=await page.goto(`${base}/films/the-truman-show/article?spoilers=full`,{waitUntil:'load',timeout:45000});if(direction==='rtl')await page.evaluate(()=>document.documentElement.dir='rtl');
  const button=page.locator('.readingOutlineTrigger');await button.waitFor({state:'visible',timeout:10000});await button.focus();await page.keyboard.press('Enter');await page.locator('.readingOutlinePanel').waitFor({state:'visible',timeout:10000});
  const metrics=await page.evaluate(()=>{const rect=e=>{const r=e.getBoundingClientRect();return{left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};const panel=document.querySelector('.readingOutlinePanel'),button=document.querySelector('.readingOutlineTrigger'),header=document.querySelector('.siteHeader'),root=document.documentElement;return{url:location.href,dir:root.dir||'ltr',innerWidth,innerHeight,scrollWidth:root.scrollWidth,header:rect(header),panel:rect(panel),button:rect(button),visible:panel.checkVisibility({checkVisibilityCSS:true})&&!panel.hidden,expanded:button.getAttribute('aria-expanded'),panelLinks:panel.querySelectorAll('a').length,scrollHeight:panel.scrollHeight,clientHeight:panel.clientHeight,active:(document.activeElement?.className??'').toString()};});
  if(shots)await page.screenshot({path:path.join(shots,`${tc.name}-${direction}.png`)});
  await page.keyboard.press('Tab');const focus=await page.evaluate(()=>({tag:document.activeElement?.tagName,href:document.activeElement?.getAttribute('href'),withinPanel:!!document.activeElement?.closest('.readingOutlinePanel'),focusVisible:document.activeElement?.matches(':focus-visible')}));await page.keyboard.press('Escape');const escape=await page.evaluate(()=>({expanded:document.querySelector('.readingOutlineTrigger')?.getAttribute('aria-expanded'),focusOnTrigger:document.activeElement===document.querySelector('.readingOutlineTrigger'),panelHidden:document.querySelector('.readingOutlinePanel')?.hidden}));
  await button.focus();await page.keyboard.press('Enter');await page.locator('.readingOutlinePanel').waitFor({state:'visible',timeout:10000});await page.keyboard.press('Tab');const target=await page.evaluate(()=>document.activeElement?.getAttribute('href'));await page.keyboard.press('Enter');await page.waitForTimeout(500);const afterLink=await page.evaluate(()=>({hash:location.hash,activeId:document.activeElement?.id,expanded:document.querySelector('.readingOutlineTrigger')?.getAttribute('aria-expanded')}));
  const leftOver=Math.max(0,tc.insets.left-metrics.panel.left),rightOver=Math.max(0,metrics.panel.right-(tc.viewport.width-tc.insets.right)),bottomOver=Math.max(0,metrics.panel.bottom-(tc.viewport.height-tc.insets.bottom));console.log(JSON.stringify({label,...tc,direction,status:res.status(),metrics,leftOver,rightOver,bottomOver,focus,escape,target,afterLink,errors}));
 }catch(e){console.log(JSON.stringify({label,...tc,direction,error:String(e),errors}));}finally{await ctx.close();}
}}finally{await browser.close();}
