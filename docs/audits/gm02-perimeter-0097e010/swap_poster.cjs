const { chromium } = require('/tmp/bm/node_modules/playwright-core');
const ARGS = ['--no-sandbox','--autoplay-policy=no-user-gesture-required'];
const BG_FREEZE = '*,*::before,*::after{animation-play-state:paused!important}.coverReelLink{box-shadow:none!important;outline:none!important}';
(async () => {
  for (const port of [3350, 3353]) for (const w of [320, 820]) {
    const browser = await chromium.launch({ executablePath:'/tmp/chromium', args: ARGS, env:{...process.env, LD_LIBRARY_PATH:'/tmp/al2023/lib'} });
    const c = await browser.newContext({ viewport:{width:w,height:900}, deviceScaleFactor:1.25 });
    const p = await c.newPage();
    await p.goto(`http://127.0.0.1:${port}/`, { waitUntil:'networkidle' }); await p.waitForTimeout(1500);
    for (let i=0;i<6;i++){ await p.evaluate(()=>{const li=document.querySelector('.coverReel li.coverReelCard');
      window.scrollTo(0,li.getBoundingClientRect().top+scrollY-(innerHeight-li.offsetHeight)/2);}); await p.waitForTimeout(380); }
    await p.mouse.move(1,1); await p.waitForTimeout(500);
    await p.addStyleTag({ content: BG_FREEZE });
    // deterministic poster->video swap: pin video opacity and pause the video element itself
    await p.evaluate(async()=>{ for(const v of document.querySelectorAll('video')){ try{v.pause();v.currentTime=2.0;}catch{} }
      await new Promise(r=>setTimeout(r,300)); });
    const geo = await p.evaluate(()=>{const r=document.querySelector('.coverReel li.coverReelCard a.coverReelLink').getBoundingClientRect();
      return {x:r.x,y:r.y,w:r.width,h:r.height};});
    const shots = [];
    for (const op of [0, 0.25, 0.5, 0.75, 1]) {
      await p.evaluate((o)=>{ document.querySelectorAll('.coverReel li.coverReelCard .coverReelVideo').forEach(v=>{
        v.style.setProperty('opacity', String(o), 'important'); v.style.setProperty('transition','none','important');
        if (o > 0) v.setAttribute('data-playing',''); }); }, op);
      await p.waitForTimeout(260);
      const S = (await p.screenshot()).toString('base64');
      shots.push({op, S});
    }
    await p.addStyleTag({ content: '.coverReelCard{visibility:hidden!important}' }); await p.waitForTimeout(320);
    const BG = (await p.screenshot()).toString('base64');
    for (const s of shots) {
      const r = await p.evaluate(async ([bg, shot, geo, dpr]) => {
        const load=async(b64)=>{const i=new Image();i.src='data:image/png;base64,'+b64;await i.decode();
          const cv=document.createElement('canvas');cv.width=i.width;cv.height=i.height;const g=cv.getContext('2d');g.drawImage(i,0,0);
          return {w:cv.width,h:cv.height,d:g.getImageData(0,0,cv.width,cv.height).data};};
        const B=await load(bg), A=await load(shot); const W=A.w,H=A.h;
        const Y=(d,o)=>0.2126*d[o]+0.7152*d[o+1]+0.0722*d[o+2];
        const bx0=Math.floor(geo.x*dpr), bx1=Math.ceil((geo.x+geo.w)*dpr);
        const by0=Math.floor(geo.y*dpr), by1=Math.ceil((geo.y+geo.h)*dpr);
        const ins=Math.round(12*dpr);
        const row=(py)=>{let n=0,s=0,c=0;for(let px=bx0+ins;px<=bx1-ins;px++){if(py<0||py>=H)continue;const o=(py*W+px)*4;
          const d=Math.abs(Y(A.d,o)-Y(B.d,o)); s+=Y(A.d,o); c++; if(d>15)n++;} return `Y${(s/c).toFixed(1)}/ink${n}`;};
        return `above1:${row(by0-1)} above2:${row(by0-2)} below:${row(by1+1)}`;
      }, [BG, s.S, geo, 1.25]);
      console.log(`${port===3353?'STATION':'MAIN   '} ${String(w).padStart(4)} video-opacity=${s.op.toFixed(2)} | ${r}`);
    }
    await c.close(); await browser.close();
  }
})();
