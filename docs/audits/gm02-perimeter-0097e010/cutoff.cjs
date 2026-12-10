const { chromium } = require('/tmp/bm/node_modules/playwright-core');
const ARGS = ['--no-sandbox','--autoplay-policy=no-user-gesture-required'];
const FREEZE = '*,*::before,*::after{animation-play-state:paused!important;transition:none!important}';
(async () => {
  for (const w of [462, 464, 466, 468, 470, 480, 486, 490, 492, 494, 496, 498]) {
    const browser = await chromium.launch({ executablePath:'/tmp/chromium', args: ARGS, env:{...process.env, LD_LIBRARY_PATH:'/tmp/al2023/lib'} });
    const c = await browser.newContext({ viewport:{width:w,height:900}, deviceScaleFactor:1.25 });
    const p = await c.newPage();
    await p.goto('http://127.0.0.1:3350/', { waitUntil:'networkidle' }); await p.waitForTimeout(1300);
    for (let i=0;i<6;i++){ await p.evaluate(()=>{const li=document.querySelector('.coverReel li.coverReelCard');
      window.scrollTo(0,li.getBoundingClientRect().top+scrollY-(innerHeight-li.offsetHeight)/2);}); await p.waitForTimeout(340); }
    const bb = await p.locator('.coverReel li.coverReelCard').first().boundingBox();
    await p.mouse.move(bb.x+bb.width/2, bb.y+bb.height/2,{steps:8}); await p.waitForTimeout(1100);
    await p.evaluate(async()=>{for(const v of document.querySelectorAll('video')){try{v.pause();v.currentTime=2.0;}catch{}} await new Promise(r=>setTimeout(r,300));});
    await p.addStyleTag({ content: FREEZE });
    await p.waitForTimeout(450);
    const geo = await p.evaluate(()=>{const a=document.querySelector('.coverReel li.coverReelCard a.coverReelLink');
      const r=a.getBoundingClientRect(); const cs=getComputedStyle(a); const tr=a.closest('.coverReel');
      return {x:r.x,y:r.y,w:+r.width.toFixed(2),h:+r.height.toFixed(2),bottom:r.bottom,dpr:devicePixelRatio,
        tf:cs.transform, ov:cs.overflow, ar:cs.aspectRatio, iso:cs.isolation, wc:cs.willChange,
        bf:cs.backdropFilter, cls:tr?tr.className:'-', reelW: tr?+tr.getBoundingClientRect().width.toFixed(1):-1};});
    const A = (await p.screenshot()).toString('base64');
    await p.addStyleTag({ content: '.coverReelCard{visibility:hidden!important}' }); await p.waitForTimeout(280);
    const B = (await p.screenshot()).toString('base64');
    const r = await p.evaluate(async ([a,b,geo])=>{
      const dpr=geo.dpr;
      const load=async(b64)=>{const i=new Image();i.src='data:image/png;base64,'+b64;await i.decode();
        const cv=document.createElement('canvas');cv.width=i.width;cv.height=i.height;const g=cv.getContext('2d');g.drawImage(i,0,0);
        return {w:cv.width,h:cv.height,d:g.getImageData(0,0,cv.width,cv.height).data};};
      const A=await load(a),B=await load(b); const W=A.w,H=A.h;
      const Y=(d,o)=>0.2126*d[o]+0.7152*d[o+1]+0.0722*d[o+2];
      const bx0=Math.floor(geo.x*dpr)+Math.round(14*dpr), bx1=Math.ceil((geo.x+geo.w)*dpr)-Math.round(14*dpr);
      const by0=Math.floor(geo.y*dpr);
      let n=0,s=0,c2=0;
      for(let px=bx0;px<=bx1;px++){const o=(by0-1)*W*4+px*4;s+=Y(A.d,o);c2++;if(Math.abs(Y(A.d,o)-Y(B.d,o))>15)n++;}
      return {Y:+(s/c2).toFixed(1),ink:n, fracT:+(geo.y*dpr%1).toFixed(2), fracB:+(geo.bottom*dpr%1).toFixed(2), hDev:+(geo.h*dpr).toFixed(2)};
    }, [A,B,geo]);
    console.log(`w=${String(w).padStart(4)} card=${String(geo.w).padStart(6)}×${String(geo.h).padStart(5)} ar=${geo.ar} tf=${geo.tf.slice(0,16)} ov=${geo.ov} iso=${geo.iso} bf=${geo.bf} | up1:Y${r.Y}/ink${r.ink} fracT=${r.fracT} fracB=${r.fracB} hDev=${r.hDev}`);
    await c.close(); await browser.close();
  }
})();
