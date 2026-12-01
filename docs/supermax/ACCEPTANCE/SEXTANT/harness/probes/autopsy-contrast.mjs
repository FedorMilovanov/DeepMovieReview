import path from 'node:path'; import { pathToFileURL } from 'node:url'; import fs from 'node:fs'; import { createRequire } from 'node:module';
const require = createRequire('/home/user/DeepMovieReview/package.json'); const sharp = require('sharp');
const pwDir='/tmp/arena-browser/node_modules'; const imp=async(r)=>import(pathToFileURL(path.join(pwDir,r)).href);
const { chromium } = await imp('playwright/index.mjs'); const pkg = await imp('@sparticuz/chromium/build/index.js'); const C = pkg.default.executablePath ? pkg.default : pkg;
const browser = await chromium.launch({ executablePath: await C.executablePath(), headless: true, args: ['--no-sandbox','--disable-dev-shm-usage'] });
const lum = ([r,g,b]) => { const f=(c)=>{c/=255;return c<=0.03928?c/12.92:((c+0.055)/1.055)**2.4}; return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b); };
const ratio=(a,b)=>{const l1=lum(a),l2=lum(b);const[hi,lo]=l1>l2?[l1,l2]:[l2,l1];return (hi+0.05)/(lo+0.05)};
const med=(arr)=>{ if(!arr.length) return null; return [0,1,2].map(i=>{const s=arr.map(p=>p[i]).sort((a,b)=>a-b);return s[Math.floor(s.length/2)]}); };
const out='/tmp/acc/autopsy';
for (const vw of [1440, 390]) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: 900 }, deviceScaleFactor: 4 }); const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:4116/labs/scene-autopsy', { waitUntil: 'load' }); await page.waitForTimeout(1200);
  const art = page.locator('.rJpx-q_sceneArt').first(); await art.scrollIntoViewIfNeeded(); await page.waitForTimeout(300);
  const bb = await art.boundingBox(); const f=`${out}/sceneArt-dpr4-${vw}.png`; await page.screenshot({ path: f, clip: { x: bb.x, y: bb.y, width: bb.width, height: bb.height } });
  const list = await page.evaluate(() => [...document.querySelectorAll('.rJpx-q_anchor')].map((e) => { const b=e.getBoundingClientRect(); const inner=[...e.querySelectorAll('*')].find(x=>/^\d\d$/.test(x.textContent.trim())); const ib=inner?inner.getBoundingClientRect():b; return { t:e.textContent.trim(), left:b.left, top:b.top, w:b.width, h:b.height, ileft:ib.left, itop:ib.top, iw:ib.width, ih:ib.height, bg:getComputedStyle(e).backgroundColor, border:getComputedStyle(e).borderColor, borderWidth:getComputedStyle(e).borderWidth, color:inner?getComputedStyle(inner).color:null, fs:inner?getComputedStyle(inner).fontSize:null }; }));
  const { data, info } = await sharp(f).raw().toBuffer({ resolveWithObject: true }); const W=info.width, H=info.height, Ch=info.channels;
  const px=(x,y)=>{const i=(y*W+x)*Ch;return [data[i],data[i+1],data[i+2]]};
  for (const a of list) {
    const cx=Math.round((a.left+a.w/2-bb.x)*4), cy=Math.round((a.top+a.h/2-bb.y)*4), r=a.w/2*4;
    const ix0=Math.round((a.ileft-bb.x)*4), iy0=Math.round((a.itop-bb.y)*4), iw=Math.round(a.iw*4), ih=Math.round(a.ih*4);
    const bgS=[], glS=[];
    for(let y=iy0;y<iy0+ih;y++)for(let x=ix0;x<ix0+iw;x++){ if(x<1||y<1||x>=W-1||y>=H-1)continue; if(Math.hypot(x-cx,y-cy)>r*0.85)continue; const p=px(x,y); (lum(p)>0.45?glS:bgS).push(p); }
    const bg=med(bgS), gl=med(glS);
    const ringS=[]; for(let a2=0;a2<360;a2+=2){ const th=a2*Math.PI/180; for(const d of [r-3,r-2,r-1,r,r+1]){ const x=Math.round(cx+d*Math.cos(th)), y=Math.round(cy+d*Math.sin(th)); if(x<0||y<0||x>=W||y>=H)continue; ringS.push(px(x,y)); } }
    const ringSorted=ringS.map(p=>lum(p)).sort((a,b)=>b-a); const ringL=ringSorted[Math.floor(ringSorted.length*0.3)]; const ringPx=ringS.find(p=>lum(p)>=ringL);
    console.log(`${vw} ${a.t} circle ${Math.round(a.w)}px bg ${a.bg} border ${a.borderWidth} ${a.border} | glyph ${a.color} ${a.fs}: n=${glS.length} med=${JSON.stringify(gl)} | inside-bg n=${bgS.length} med=${JSON.stringify(bg)} | glyph/inside-bg ${gl&&bg?ratio(gl,bg).toFixed(2):'n/a'} | ring lum≈${ringL.toFixed(2)} med=${JSON.stringify(ringPx)} | glyph/ring ${gl&&ringPx?ratio(gl,ringPx).toFixed(2):'n/a'}`);
  }
  await ctx.close();
}
await browser.close();
