const { chromium } = require('/tmp/bm/node_modules/playwright-core');
const ARGS = ['--no-sandbox','--autoplay-policy=no-user-gesture-required'];
const FREEZE = '*,*::before,*::after{animation-play-state:paused!important;transition:none!important}';
// Goal: decide whether the artefact follows ASPECT RATIO (layout) or the promo/overflow mechanism.
// Lesson from the rejected run: verify getComputedStyle().aspectRatio AND the resulting box BEFORE
// measuring, and abort the sample if the override did not take.
async function run(port, w, css, label) {
  const browser = await chromium.launch({ executablePath:'/tmp/chromium', args: ARGS, env:{...process.env, LD_LIBRARY_PATH:'/tmp/al2023/lib'} });
  const c = await browser.newContext({ viewport:{width:w,height:900}, deviceScaleFactor:1.25 });
  const p = await c.newPage();
  await p.goto(`http://127.0.0.1:${port}/`, { waitUntil:'networkidle' }); await p.waitForTimeout(1400);
  for (let i=0;i<6;i++){ await p.evaluate(()=>{const li=document.querySelector('.coverReel li.coverReelCard');
    window.scrollTo(0,li.getBoundingClientRect().top+scrollY-(innerHeight-li.offsetHeight)/2);}); await p.waitForTimeout(360); }
  const bb = await p.locator('.coverReel li.coverReelCard').first().boundingBox();
  await p.mouse.move(bb.x+bb.width/2, bb.y+bb.height/2,{steps:8}); await p.waitForTimeout(1100);
  await p.evaluate(async()=>{for(const v of document.querySelectorAll('video')){try{v.pause();v.currentTime=2.0;}catch{}} await new Promise(r=>setTimeout(r,300));});
  await p.addStyleTag({ content: FREEZE + css });
  await p.waitForTimeout(520);
  const geo = await p.evaluate(()=>{const a=document.querySelector('.coverReel li.coverReelCard a.coverReelLink');
    const r=a.getBoundingClientRect(); const cs=getComputedStyle(a);
    return {x:r.x,y:r.y,w:+r.width.toFixed(2),h:+r.height.toFixed(2),bottom:r.bottom,dpr:devicePixelRatio,
      ar:cs.aspectRatio, ov:cs.overflow};});
  const expect = label.includes('2.39') ? '2.39' : '16';
  const measuredAr = (geo.w/geo.h).toFixed(2);
  const arOk = Math.abs(geo.w/geo.h - (expect==='2.39'?2.39:16/11)) < 0.02;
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
    const row=(py)=>{ if(py<0||py>=H) return {Y:null,ink:-1}; let n=0,s=0,c=0;
      for(let px=bx0;px<=bx1;px++){const o=(py*W+px)*4;s+=Y(A.d,o);c++;if(Math.abs(Y(A.d,o)-Y(B.d,o))>15)n++;}
      return {Y:+(s/c).toFixed(1),ink:n}; };
    return { up1: row(by0-1), dn1: row(by1+1) };
  }, [A,B,geo]);
  console.log(`${label.padEnd(34)} :${port} card=${geo.w}×${geo.h} measuredAR=${measuredAr} declaredAR=${geo.ar} overrideOK=${arOk?'YES':'NO'} ov=${geo.ov} | up1:Y${r.up1.Y}/ink${r.up1.ink} dn1:Y${r.dn1.Y}/ink${r.dn1.ink}`);
  await c.close(); await browser.close();
}
(async () => {
  for (const port of [3350, 3353]) {
    await run(port, 820, '', '820 baseline (2.39)');
    await run(port, 820, '.coverReelLink{aspect-ratio:16/11!important}', '820 forced 16/11');
    await run(port, 384, '', '384 baseline (16)');
    await run(port, 384, '.coverReelLink{aspect-ratio:2.39/1!important}', '384 forced 2.39/1');
  }
})();
