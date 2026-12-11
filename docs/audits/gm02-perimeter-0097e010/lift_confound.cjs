const { chromium } = require('/tmp/bm/node_modules/playwright-core');
const ARGS = ['--no-sandbox','--autoplay-policy=no-user-gesture-required'];
// Confound check: the 451px seen mid-lift for bf:visible may be the HIDDEN frame not matching
// the box because the lift keeps moving between the two screenshots. Freeze BOTH frames by
// pausing the transition first, then toggling visibility.
(async () => {
  for (const [label, css] of [['bf:visible','.coverReelLink{backface-visibility:visible!important}'],['as-is (bf:hidden)','']]) {
    const browser = await chromium.launch({ executablePath:'/tmp/chromium', args: ARGS, env:{...process.env, LD_LIBRARY_PATH:'/tmp/al2023/lib'} });
    const c = await browser.newContext({ viewport:{width:486,height:900}, deviceScaleFactor:1.25 });
    const p = await c.newPage();
    await p.goto('http://127.0.0.1:3350/', { waitUntil:'networkidle' }); await p.waitForTimeout(1400);
    for (let i=0;i<6;i++){ await p.evaluate(()=>{const li=document.querySelector('.coverReel li.coverReelCard');
      window.scrollTo(0,li.getBoundingClientRect().top+scrollY-(innerHeight-li.offsetHeight)/2);}); await p.waitForTimeout(360); }
    await p.mouse.move(1,1); await p.waitForTimeout(450);
    await p.evaluate(async()=>{for(const v of document.querySelectorAll('video')){try{v.pause();v.currentTime=2.0;}catch{}} await new Promise(r=>setTimeout(r,320));});
    await p.addStyleTag({ content: css + '.coverReelLink{box-shadow:inset 0 0 0 1px rgba(232,203,161,.85)!important;transition-duration:3.5s!important}' });
    await p.waitForTimeout(400);
    const bb = await p.locator('.coverReel li.coverReelCard').first().boundingBox();
    await p.mouse.move(bb.x+bb.width/2, bb.y+bb.height/2, { steps: 4 });
    await p.waitForTimeout(370);
    // freeze mid-lift
    await p.evaluate(()=>{ for (const a of document.getAnimations()) { try{a.pause();}catch{} } });
    await p.waitForTimeout(150);
    const g1 = await p.evaluate(()=>{const r=document.querySelector('.coverReel li.coverReelCard a.coverReelLink').getBoundingClientRect();
      return {top:+r.y.toFixed(3), y:r.y, x:r.x, w:r.width, bottom:r.bottom};});
    const A = (await p.screenshot()).toString('base64');
    const g2 = await p.evaluate(()=>{const r=document.querySelector('.coverReel li.coverReelCard a.coverReelLink').getBoundingClientRect();
      return {top:+r.y.toFixed(3)};});
    const A2 = (await p.screenshot()).toString('base64');
    await p.addStyleTag({ content: '.coverReelCard{visibility:hidden!important}' });
    await p.waitForTimeout(300);
    const B = (await p.screenshot()).toString('base64');
    const r = await p.evaluate(async ([a,b,geo])=>{
      const dpr=1.25;
      const load=async(b64)=>{const i=new Image();i.src='data:image/png;base64,'+b64;await i.decode();
        const cv=document.createElement('canvas');cv.width=i.width;cv.height=i.height;const g=cv.getContext('2d');g.drawImage(i,0,0);
        return {w:cv.width,h:cv.height,d:g.getImageData(0,0,cv.width,cv.height).data};};
      const A=await load(a),B=await load(b); const W=A.w,H=A.h;
      const Y=(d,o)=>0.2126*d[o]+0.7152*d[o+1]+0.0722*d[o+2];
      const bx0=Math.floor(geo.x*dpr), bx1=Math.ceil((geo.x+geo.w)*dpr);
      const row=(py)=>{let n=0,s=0,c2=0;for(let px=Math.floor(bx0+14*1.25);px<=Math.ceil(bx1-14*1.25);px++){const o=(py*W+px)*4;
        s+=Y(A.d,o);c2++;if(Math.abs(Y(A.d,o)-Y(B.d,o))>15)n++;}return{Y:+(s/c2).toFixed(1),ink:n};};
      const by0=Math.floor(geo.y*dpr);
      return { up0:row(by0), up1:row(by0-1), up2:row(by0-2), up3:row(by0-3), fracT:+(geo.y*dpr%1).toFixed(3) };
    }, [A,B,g1]);
    console.log(`${label.padEnd(16)} frozenTop=${g1.top} (moved ${(g1.top-g2.top).toFixed(3)}px between frames) fracT=${r.fracT} | up0:Y${r.up0.Y}/ink${r.up0.ink} up1:Y${r.up1.Y}/ink${r.up1.ink} up2:Y${r.up2.Y}/ink${r.up2.ink} up3:Y${r.up3.Y}/ink${r.up3.ink}`);
    await c.close(); await browser.close();
  }
})();
