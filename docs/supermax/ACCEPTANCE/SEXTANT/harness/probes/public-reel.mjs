// Public-mode checks and rendered draft-card observation; diagnostic, not the complete CI smoke.
// Usage: BROWSER_DIR=/tmp/sextant-public/browser node public-reel.mjs <base-url> <label>
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const [input,label]=process.argv.slice(2), root=process.env.BROWSER_DIR;
if (!input||!label||!root) throw Error('Usage: BROWSER_DIR=<prefix> node public-reel.mjs <base-url> <label>');
const base=input.replace(/\/$/,'');
const pkg=path.join(root,'node_modules');
const {chromium}=await import(pathToFileURL(path.join(pkg,'playwright-core/index.mjs')).href);
const {default:chromiumPackage}=await import(pathToFileURL(path.join(pkg,'@sparticuz/chromium/build/index.js')).href);
const pages={};
for (const [name,url] of Object.entries({home:'/',films:'/films',robots:'/robots.txt',sitemap:'/sitemap.xml',draft:'/films/the-fast-and-the-furious',pilot:'/films/pilot-film',labs:'/labs/six-lenses'})) {
 const response=await fetch(base+url); const text=await response.text();
 pages[name]={status:response.status,bytes:Buffer.byteLength(text),draftTitle:text.includes('Форсаж'),pilotTitle:text.includes('Pilot Film'),publishedTitle:text.includes('Шоу Трумана')};
 if(name==='robots') pages[name].lines=text.trim().split(/\r?\n/);
 if(name==='sitemap') pages[name].locs=[...text.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
 if(name==='labs') pages[name].robots=text.match(/<meta name="robots" content="([^"]+)"/i)?.[1]??null;
}
const browser=await chromium.launch({executablePath:await chromiumPackage.executablePath(),headless:true,args:['--no-sandbox']});
console.log(JSON.stringify({kind:'http',label,pages,browser:browser.version()}));
try {
 for(const [width,height] of [[390,844],[1440,900]]) {
  const context=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'}); const errors=[];
  try {
   const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
   await page.goto(base+'/',{waitUntil:'load'});const card=page.locator('.coverReelCard').filter({hasText:'Форсаж'});
   const count=await card.count(); if(count!==1) throw Error(`Expected one title card, found ${count}`);
   const read=async()=>card.evaluate(el=>{const title=el.querySelector('.coverReelTitle strong'), clickable=el.querySelector('.coverReelLink'),track=el.closest('.coverReelTrack');const r=title.getBoundingClientRect(),t=track.getBoundingClientRect(),c=getComputedStyle(title);return {title:title.textContent.trim(),statusText:el.querySelector('.coverReelAvailability')?.textContent?.trim(),statusState:el.querySelector('.coverReelAvailability')?.getAttribute('data-state'),element:clickable?.tagName,href:clickable?.getAttribute('href'),checkVisibility:title.checkVisibility(),titleRect:{left:r.left,right:r.right,top:r.top,bottom:r.bottom},trackRect:{left:t.left,right:t.right,top:t.top,bottom:t.bottom},display:c.display,visibility:c.visibility,opacity:c.opacity,intersectsViewportAndTrack:Math.min(r.right,t.right,innerWidth)>Math.max(r.left,t.left,0)&&Math.min(r.bottom,t.bottom,innerHeight)>Math.max(r.top,t.top,0),scrollX,scrollY};});
   const before=await read(); await page.locator('.coverReel').scrollIntoViewIfNeeded(); await page.getByRole('button',{name:'Следующая обложка'}).click(); await page.waitForTimeout(400);const after=await read();
   console.log(JSON.stringify({kind:'browser',label,width,height,count,before,after,errors}));
  } finally {await context.close();}
 }
} finally {await browser.close();}
