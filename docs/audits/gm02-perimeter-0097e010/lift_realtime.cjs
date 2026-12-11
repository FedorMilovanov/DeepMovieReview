const { chromium } = require('/tmp/bm/node_modules/playwright-core');
const ARGS = ['--no-sandbox','--autoplay-policy=no-user-gesture-required'];
const F = '*,*::before,*::after{animation-play-state:paused!important}';
const VAR = { 'as-is (bf:hidden)':'', 'bf:visible':'.coverReelLink{backface-visibility:visible!important;-webkit-backface-visibility:visible!important}' };
// Real-time capture of the 350ms lift: screenshot the SAME instant for "card visible" and
// "card hidden" by toggling visibility inside one rAF, so the pair is in-phase.
(async () => {
  for (const [label, css] of Object.entries(VAR)) {
    const browser = await chromium.launch({ executablePath:'/tmp/chromium', args: ARGS, env:{...process.env, LD_LIBRARY_PATH:'/tmp/al2023/lib'} });
    const c = await browser.newContext({ viewport:{width:486,height:900}, deviceScaleFactor:1.25 });
    const p = await c.newPage();
    await p.goto('http://127.0.0.1:3350/', { waitUntil:'networkidle' }); await p.waitForTimeout(1400);
    for (let i=0;i<6;i++){ await p.evaluate(()=>{const li=document.querySelector('.coverReel li.coverReelCard');
      window.scrollTo(0,li.getBoundingClientRect().top+scrollY-(innerHeight-li.offsetHeight)/2);}); await p.waitForTimeout(360); }
    await p.mouse.move(1,1); await p.waitForTimeout(450);
    await p.evaluate(async()=>{for(const v of document.querySelectorAll('video')){try{v.pause();v.currentTime=2.0;}catch{}} await new Promise(r=>setTimeout(r,320));});
    await p.addStyleTag({ content: F + css + '.coverReelLink{box-shadow:inset 0 0 0 1px rgba(232,203,161,.85)!important}' });
    await p.waitForTimeout(450);
    const bb = await p.locator('.coverReel li.coverReelCard').first().boundingBox();
    // slow the lift 10x so real-time screenshots land inside it deterministically
    await p.addStyleTag({ content: '.coverReelLink{transition-duration:3.5s!important}' });
    await p.waitForTimeout(200);
    await p.mouse.move(bb.x+bb.width/2, bb.y+bb.height/2, { steps: 4 });
    for (const wait of [300, 700, 1100, 1600, 2200, 3000]) {
      await p.waitForTimeout(wait === 300 ? 300 : 400);
      const geo = await p.evaluate(()=>{const r=document.querySelector('.coverReel li.coverReelCard a.coverReelLink').getBoundingClientRect();
        return {x:r.x,y:r.y,w:r.width,bottom:r.bottom,tf:getComputedStyle(document.querySelector('.coverReel li.coverReelCard a.coverReelLink')).transform.slice(0,24)};});
      const A = (await p.screenshot()).toString('base64');
      await p.addStyleTag({ content: '.coverReelCard{visibility:hidden!important}' }); await p.waitForTimeout(120);
      const B = (await p.screenshot()).toString('base64');
      await p.evaluate(()=>{ [...document.querySelectorAll('style')].filter(s=>s.textContent.includes('.coverReelCard{visibility:hidden')).forEach(s=>s.remove()); });
      await p.waitForTimeout(120);
      const r = await p.evaluate(async ([a,b,geo])=>{
        const dpr=1.25;
        const load=async(b64)=>{const i=new Image();i.src='data:image/png;base64,'+b64;await i.decode();
          const cv=document.createElement('canvas');cv.width=i.width;cv.height=i.height;const g=cv.getContext('2d');g.drawImage(i,0,0);
          return {w:cv.width,h:cv.height,d:g.getImageData(0,0,cv.width,cv.height).data};};
        const A=await load(a),B=await load(b); const W=A.w,H=A.h;
        const Y=(d,o)=>0.2126*d[o]+0.7152*d[o+1]+0.0722*d[o+2];
        const bx0=Math.floor(geo.x*dpr), bx1=Math.ceil((geo.x+geo.w)*dpr);
        const by0=Math.floor(geo.y*dpr), by1=Math.ceil(geo.bottom*dpr);
        const ins=Math.round(14*dpr);
        const row=(py)=>{let n=0,s=0,c2=0;for(let px=bx0+ins;px<=bx1-ins;px++){if(py<0||py>=H)return{Y:null,ink:-1};
          const o=(py*W+px)*4;s+=Y(A.d,o);c2++;if(Math.abs(Y(A.d,o)-Y(B.d,o))>15)n++;}return{Y:+(s/c2).toFixed(1),ink:n};};
        return {up:row(by0-1), dn:row(by1+1), fracT:+(geo.y*dpr%1).toFixed(2)};
      }, [A,B,geo]);
      console.log(`${label.padEnd(16)} ${geo.tf.padEnd(26)} fracT=${r.fracT} | up1:Y${r.up.Y}/ink${r.up.ink} dn1:Y${r.dn.Y}/ink${r.dn.ink}`);
    }
    await c.close(); await browser.close();
  }
})();
