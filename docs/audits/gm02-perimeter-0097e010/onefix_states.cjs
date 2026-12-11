const { chromium } = require('/tmp/bm/node_modules/playwright-core');
const ARGS = ['--no-sandbox','--autoplay-policy=no-user-gesture-required'];
const F = '*,*::before,*::after{animation-play-state:paused!important;transition:none!important}';
const FIX = '.coverReelLink{-webkit-backface-visibility:visible!important;backface-visibility:visible!important}';
// Does the one-property fix hold in focus, reduced-motion and forced-colors, or only in hover?
async function run(port, w, state, opts, fix) {
  const browser = await chromium.launch({ executablePath:'/tmp/chromium', args: ARGS, env:{...process.env, LD_LIBRARY_PATH:'/tmp/al2023/lib'} });
  const c = await browser.newContext({ viewport:{width:w,height:900}, deviceScaleFactor:1.25, ...opts });
  const p = await c.newPage();
  await p.goto(`http://127.0.0.1:${port}/`, { waitUntil:'networkidle' }); await p.waitForTimeout(1400);
  for (let i=0;i<6;i++){ await p.evaluate(()=>{const li=document.querySelector('.coverReel li.coverReelCard');
    window.scrollTo(0,li.getBoundingClientRect().top+scrollY-(innerHeight-li.offsetHeight)/2);}); await p.waitForTimeout(360); }
  if (state === 'focus') { await p.locator('.coverReel li.coverReelCard a.coverReelLink').first().focus(); }
  else if (state === 'hover') { const bb = await p.locator('.coverReel li.coverReelCard').first().boundingBox();
    await p.mouse.move(bb.x+bb.width/2, bb.y+bb.height/2,{steps:8}); }
  else { await p.mouse.move(1,1); }
  await p.waitForTimeout(1200);
  await p.evaluate(async()=>{for(const v of document.querySelectorAll('video')){try{v.pause();v.currentTime=2.0;}catch{}} await new Promise(r=>setTimeout(r,320));});
  await p.addStyleTag({ content: F + (fix?FIX:'') });
  await p.waitForTimeout(480);
  const geo = await p.evaluate(()=>{const a=document.querySelector('.coverReel li.coverReelCard a.coverReelLink');
    const r=a.getBoundingClientRect(); const cs=getComputedStyle(a);
    return {x:r.x,y:r.y,w:r.width,bottom:r.bottom,dpr:devicePixelRatio,bf:cs.backfaceVisibility,sh:cs.boxShadow.slice(0,26),ol:cs.outlineWidth};});
  const A = (await p.screenshot()).toString('base64');
  await p.addStyleTag({ content: '.coverReelCard{visibility:hidden!important}' }); await p.waitForTimeout(300);
  const B = (await p.screenshot()).toString('base64');
  const r = await p.evaluate(async ([a,b,geo])=>{
    const dpr=geo.dpr;
    const load=async(b64)=>{const i=new Image();i.src='data:image/png;base64,'+b64;await i.decode();
      const cv=document.createElement('canvas');cv.width=i.width;cv.height=i.height;const g=cv.getContext('2d');g.drawImage(i,0,0);
      return {w:cv.width,h:cv.height,d:g.getImageData(0,0,cv.width,cv.height).data};};
    const A=await load(a),B=await load(b); const W=A.w,H=A.h;
    const Y=(d,o)=>0.2126*d[o]+0.7152*d[o+1]+0.0722*d[o+2];
    const bx0=Math.floor(geo.x*dpr)+Math.round(14*dpr), bx1=Math.ceil((geo.x+geo.w)*dpr)-Math.round(14*dpr);
    const by0=Math.floor(geo.y*dpr), by1=Math.ceil(geo.bottom*dpr);
    const row=(py)=>{ if(py<0||py>=H) return {Y:null,ink:-1}; let n=0,s=0,c2=0;
      for(let px=bx0;px<=bx1;px++){const o=(py*W+px)*4;s+=Y(A.d,o);c2++;if(Math.abs(Y(A.d,o)-Y(B.d,o))>15)n++;}
      return {Y:+(s/c2).toFixed(1),ink:n}; };
    return {up:row(by0-1), dn:row(by1+1)};
  }, [A,B,geo]);
  console.log(`w=${w} ${state.padEnd(6)} fix=${fix?'ON ':'off'} bf=${geo.bf.padEnd(8)} shadow=${geo.sh.slice(0,18)} outline=${geo.ol} | up1:Y${String(r.up.Y).padStart(5)}/ink${String(r.up.ink).padStart(3)} dn1:Y${String(r.dn.Y).padStart(5)}/ink${String(r.dn.ink).padStart(3)}`);
  await c.close(); await browser.close();
}
(async () => {
  for (const fix of [false, true])
    for (const [state, opts] of [['rest',{}],['hover',{}],['focus',{}],['reduced',{reducedMotion:'reduce'}],['fcolors',{forcedColors:'active'}]])
      for (const w of [320, 486]) await run(3350, w, state, opts, fix);
})();
