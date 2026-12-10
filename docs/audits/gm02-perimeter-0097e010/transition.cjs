const { chromium } = require('/tmp/bm/node_modules/playwright-core');
const ARGS = ['--no-sandbox','--autoplay-policy=no-user-gesture-required'];
// Deterministic transition sampling: CSS transitions are exposed via getAnimations();
// we pause them and drive currentTime, so a "frame" is a reproducible state, not luck.
const FREEZE_BG = '*,*::before,*::after{animation-play-state:paused!important}';
async function setup(browser, port, w) {
  const c = await browser.newContext({ viewport:{width:w,height:900}, deviceScaleFactor:1.25 });
  const p = await c.newPage();
  await p.goto(`http://127.0.0.1:${port}/`, { waitUntil:'networkidle' }); await p.waitForTimeout(1400);
  for (let i=0;i<6;i++){ await p.evaluate(()=>{const li=document.querySelector('.coverReel li.coverReelCard');
    window.scrollTo(0,li.getBoundingClientRect().top+scrollY-(innerHeight-li.offsetHeight)/2);}); await p.waitForTimeout(380); }
  await p.mouse.move(1,1); await p.waitForTimeout(600);
  await p.addStyleTag({ content: FREEZE_BG });
  await p.evaluate(async()=>{for(const v of document.querySelectorAll('video')){try{v.pause();v.currentTime=2.0;}catch{}} await new Promise(r=>setTimeout(r,320));});
  await p.waitForTimeout(500);
  return { c, p };
}
async function background(p) {
  await p.addStyleTag({ content: '.coverReelCard{visibility:hidden!important}' });
  await p.waitForTimeout(320);
  const bg = (await p.screenshot()).toString('base64');
  await p.evaluate(()=>{ const s=[...document.querySelectorAll('style')].pop(); if(s && s.textContent.includes('coverReelCard{visibility:hidden')) s.remove(); });
  await p.waitForTimeout(320);
  return bg;
}
async function measure(bg, shot, geo, dpr) {
  return null;
}
(async () => {
  const out = [];
  for (const port of [3350, 3353]) for (const w of [320, 820]) {
    const browser = await chromium.launch({ executablePath:'/tmp/chromium', args: ARGS, env:{...process.env, LD_LIBRARY_PATH:'/tmp/al2023/lib'} });
    const { c, p } = await setup(browser, port, w);
    const BG = await background(p);
    const bb = await p.locator('.coverReel li.coverReelCard').first().boundingBox();
    // hover on -> then freeze every running transition and step through time
    await p.mouse.move(bb.x+bb.width/2, bb.y+bb.height/2, { steps: 6 });
    await p.evaluate(() => { for (const a of document.getAnimations()) { try { a.pause(); } catch {} } });
    await p.waitForTimeout(120);
    const samples = [];
    const times = [0, 60, 120, 175, 240, 300, 350, 430, 520, 600];
    for (const t of times) {
      const geo = await p.evaluate((t) => {
        for (const a of document.getAnimations()) { try { a.currentTime = Math.min(t, a.effect.getTiming().duration || t); } catch {} }
        const a = document.querySelector('.coverReel li.coverReelCard a.coverReelLink');
        const r = a.getBoundingClientRect();
        const cts = [...document.querySelectorAll('.coverReelMediaContent,.coverReelPoster,.coverReelVideo')].map(e=>getComputedStyle(e).transform);
        return { x:r.x, y:r.y, w:r.width, h:r.height, ts: cts };
      }, t);
      await p.waitForTimeout(60);
      const cur = await p.evaluate(()=>{const r=document.querySelector('.coverReel li.coverReelCard a.coverReelLink').getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};});
      const S = (await p.screenshot()).toString('base64');
      samples.push({ t, geo: cur, S });
    }
    // one round-trip measurement per frame, against the SAME static background
    for (const s of samples) {
      const r = await p.evaluate(async ([bg, shot, geo, dpr]) => {
        const load=async(b64)=>{const i=new Image();i.src='data:image/png;base64,'+b64;await i.decode();
          const cv=document.createElement('canvas');cv.width=i.width;cv.height=i.height;const g=cv.getContext('2d');g.drawImage(i,0,0);
          return {w:cv.width,h:cv.height,d:g.getImageData(0,0,cv.width,cv.height).data};};
        const B=await load(bg), A=await load(shot); const W=A.w,H=A.h;
        const Y=(d,o)=>0.2126*d[o]+0.7152*d[o+1]+0.0722*d[o+2];
        const bx0=Math.floor(geo.x*dpr), bx1=Math.ceil((geo.x+geo.w)*dpr);
        const by0=Math.floor(geo.y*dpr), by1=Math.ceil((geo.y+geo.h)*dpr);
        const ins=Math.round(12*dpr);
        const row=(py)=>{let n=0,s=0,c=0,maxd=0;
          for(let px=bx0+ins;px<=bx1-ins;px++){ if(px<0||px>=W||py<0||py>=H) continue; const o=(py*W+px)*4;
            const d=Math.abs(Y(A.d,o)-Y(B.d,o)); s+=Y(A.d,o); c++; if(d>maxd)maxd=d; if(d>15)n++; }
          return {Y:+(s/c).toFixed(1), ink:n, max:Math.round(maxd)};};
        return { above: row(by0-1), above2: row(by0-2), below: row(by1+1) };
      }, [BG, s.S, s.geo, 1.25]);
      console.log(`${port===3353?'STATION':'MAIN   '} ${String(w).padStart(4)} t=${String(s.t).padStart(3)}ms  above2:Y${r.above2.Y}/ink${r.above2.ink}  above1:Y${r.above.Y}/ink${r.above.ink}  below:Y${r.below.Y}/ink${r.below.ink} | ${s.geo.ts ? '' : ''}${JSON.stringify(s.geo).slice(0,0)}`);
    }
    await c.close(); await browser.close();
  }
})();
