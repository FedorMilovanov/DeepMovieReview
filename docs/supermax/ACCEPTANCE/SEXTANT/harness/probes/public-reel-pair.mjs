// Compares public and preview surfaces on one SHA; point probe, not a full CI audit.
// Usage: BROWSER_DIR=/tmp/sextant-public/browser SHOTS=/tmp/sextant-verify/shots node public-reel-pair.mjs public=http://host preview=http://host
import path from 'node:path'; import {pathToFileURL} from 'node:url'; import {mkdir} from 'node:fs/promises';
const pkg=path.join(process.env.BROWSER_DIR||'', 'node_modules');
if(!process.env.BROWSER_DIR) throw Error('BROWSER_DIR is required');
const {chromium}=await import(pathToFileURL(path.join(pkg,'playwright-core/index.mjs')).href);
const {default:C}=await import(pathToFileURL(path.join(pkg,'@sparticuz/chromium/build/index.js')).href);
const targets=process.argv.slice(2).map(s=>{const at=s.indexOf('=');if(at<1)throw Error('expected label=url');return {label:s.slice(0,at),base:s.slice(at+1).replace(/\/$/,'')}}); if(!targets.length)throw Error('no targets');
const browser=await chromium.launch({executablePath:await C.executablePath(),headless:true,args:['--no-sandbox']});
console.log(JSON.stringify({kind:'metadata',browser:browser.version(),note:'production builds; reduced motion; not complete smoke'}));
if(process.env.SHOTS) await mkdir(process.env.SHOTS,{recursive:true});
try{for(const {label,base} of targets){
 const pages={};for(const [name,route] of Object.entries({home:'/',films:'/films',draft:'/films/the-fast-and-the-furious',pilot:'/films/pilot-film',robots:'/robots.txt',sitemap:'/sitemap.xml'})){
  const r=await fetch(base+route);const text=await r.text();pages[name]={status:r.status,bytes:Buffer.byteLength(text),draftTitle:text.includes('Форсаж'),publishedTitle:text.includes('Шоу Трумана')};
  if(name==='robots')pages[name].lines=text.trim().split(/\r?\n/);if(name==='sitemap')pages[name].locs=[...text.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
 }
 console.log(JSON.stringify({kind:'http',label,pages}));
 for(const [width,height] of [[390,844],[1440,900]]){
  const ctx=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});const errors=[];
  try{const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(base+'/',{waitUntil:'load'}); const reel=page.locator('.coverReel');await reel.scrollIntoViewIfNeeded();
   const measure=()=>page.evaluate(()=>{const track=document.querySelector('.coverReelTrack'), cards=[...document.querySelectorAll('.coverReelCard')];return {cards:cards.map(e=>{const t=e.querySelector('.coverReelTitle strong');const link=e.querySelector('.coverReelLink');const r=t.getBoundingClientRect(),cardRect=e.getBoundingClientRect();return {cardWidth:cardRect.width,title:t.textContent.trim(),state:e.querySelector('.coverReelAvailability')?.getAttribute('data-state'),status:e.querySelector('.coverReelAvailability')?.textContent.trim(),tag:link.tagName,href:link.getAttribute('href'),titleRect:{left:r.left,right:r.right,top:r.top,bottom:r.bottom}}}),track:{clientWidth:track.clientWidth,scrollWidth:track.scrollWidth,scrollLeft:track.scrollLeft},nav:[...document.querySelectorAll('.coverReelNav button')].map(e=>({name:e.getAttribute('aria-label'),disabled:e.disabled})),overflowX:document.documentElement.scrollWidth-innerWidth};});
   const initial=await measure(); if(process.env.SHOTS)await reel.screenshot({path:path.join(process.env.SHOTS,`${label}-${width}.png`)});
   const next=page.getByRole('button',{name:'Следующая обложка'});let after=null;if(await next.isEnabled()){await next.click();await page.waitForTimeout(400);after=await measure();if(process.env.SHOTS)await reel.screenshot({path:path.join(process.env.SHOTS,`${label}-${width}-next.png`)});}
   console.log(JSON.stringify({kind:'browser',label,width,height,initial,after,errors}));
  }finally{await ctx.close();}
 }
}}finally{await browser.close();}
