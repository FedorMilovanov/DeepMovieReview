const { chromium } = require('/tmp/bm/node_modules/playwright-core');
const ARGS = ['--no-sandbox','--autoplay-policy=no-user-gesture-required'];
const FREEZE = '*,*::before,*::after{animation-play-state:paused!important;transition:none!important}';
(async () => {
  for (const decor of ['ON','OFF']) for (const port of [3350, 3353]) {
    const browser = await chromium.launch({ executablePath:'/tmp/chromium', args: ARGS, env:{...process.env, LD_LIBRARY_PATH:'/tmp/al2023/lib'} });
    const c = await browser.newContext({ viewport:{width:320,height:900}, deviceScaleFactor:1.25 });
    const p = await c.newPage();
    await p.goto(`http://127.0.0.1:${port}/`, { waitUntil:'networkidle' }); await p.waitForTimeout(1400);
    for (let i=0;i<6;i++){ await p.evaluate(()=>{const li=document.querySelector('.coverReel li.coverReelCard');
      window.scrollTo(0,li.getBoundingClientRect().top+scrollY-(innerHeight-li.offsetHeight)/2);}); await p.waitForTimeout(380); }
    await p.locator('.coverReel li.coverReelCard a.coverReelLink').first().focus();
    await p.waitForTimeout(600);
    await p.addStyleTag({ content: FREEZE + (decor==='OFF' ? '.coverReelLink{box-shadow:none!important;outline:none!important}' : '') });
    await p.evaluate(async()=>{for(const v of document.querySelectorAll('video')){try{v.pause();v.currentTime=2.0;}catch{}} await new Promise(r=>setTimeout(r,300));});
    await p.waitForTimeout(600);
    const geo = await p.evaluate(()=>{const r=document.querySelector('.coverReel li.coverReelCard a.coverReelLink').getBoundingClientRect();
      return {x:+r.x.toFixed(2),y:+r.y.toFixed(2),w:+r.width.toFixed(2),h:+r.height.toFixed(2), vh: innerHeight,
        scrollY: window.scrollY, trackPad: getComputedStyle(document.querySelector('.coverReelTrack')).paddingTop};});
    const A = (await p.screenshot()).toString('base64');
    await p.addStyleTag({ content: '.coverReelCard{visibility:hidden!important}' }); await p.waitForTimeout(320);
    const B = (await p.screenshot()).toString('base64');
    const r = await p.evaluate(async ([a,b,geo,dpr])=>{
      const load=async(b64)=>{const i=new Image();i.src='data:image/png;base64,'+b64;await i.decode();
        const cv=document.createElement('canvas');cv.width=i.width;cv.height=i.height;const g=cv.getContext('2d');g.drawImage(i,0,0);
        return {w:cv.width,h:cv.height,d:g.getImageData(0,0,cv.width,cv.height).data};};
      const A=await load(a),B=await load(b); const W=A.w,H=A.h;
      const Y=(d,o)=>0.2126*d[o]+0.7152*d[o+1]+0.0722*d[o+2];
      const bx0=Math.floor(geo.x*dpr),bx1=Math.ceil((geo.x+geo.w)*dpr);
      const by0=Math.floor(geo.y*dpr),by1=Math.ceil((geo.y+geo.h)*dpr);
      const ins=Math.round(12*dpr);
      const row=(py)=>{ if(py<0||py>=H) return `oob(y${py})`; let n=0,s=0,c=0;
        for(let px=Math.max(0,bx0+ins);px<=Math.min(W-1,bx1-ins);px++){const o=(py*W+px)*4;
          const d=Math.abs(Y(A.d,o)-Y(B.d,o));s+=Y(A.d,o);c++;if(d>15)n++;}
        return c? `Y${(s/c).toFixed(1)}/ink${n}` : 'empty';};
      return { shot:[W,H], box:[bx0,by0,bx1,by1], rows: [1,2,3,4].map(k=>`+${k}:${row(by0-k)} /-${k}:${row(by1+k)}`) };
    }, [A,B,geo,1.25]);
    console.log(`320 decor ${decor} ${port===3353?'STATION':'MAIN   '} geo=${JSON.stringify(geo)}\n   shot=${r.shot} box=${r.box} ${r.rows.join(' ')}`);
    await c.close(); await browser.close();
  }
})();
