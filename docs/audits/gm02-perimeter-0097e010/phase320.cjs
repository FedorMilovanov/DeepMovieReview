const { chromium } = require('/tmp/bm/node_modules/playwright-core');
const ARGS = ['--no-sandbox','--autoplay-policy=no-user-gesture-required'];
const FREEZE = '*,*::before,*::after{animation-play-state:paused!important;transition:none!important}';
// Sub-pixel phase sweep WITHOUT adding a transform (a transform would promote the card and
// could itself mask the artefact). We scroll by fractional CSS px instead.
(async () => {
  for (const port of [3350, 3353]) {
    const browser = await chromium.launch({ executablePath:'/tmp/chromium', args: ARGS, env:{...process.env, LD_LIBRARY_PATH:'/tmp/al2023/lib'} });
    const c = await browser.newContext({ viewport:{width:320,height:900}, deviceScaleFactor:1.25 });
    const p = await c.newPage();
    await p.goto(`http://127.0.0.1:${port}/`, { waitUntil:'networkidle' }); await p.waitForTimeout(1400);
    for (let i=0;i<6;i++){ await p.evaluate(()=>{const li=document.querySelector('.coverReel li.coverReelCard');
      window.scrollTo(0,li.getBoundingClientRect().top+scrollY-(innerHeight-li.offsetHeight)/2);}); await p.waitForTimeout(380); }
    const bb = await p.locator('.coverReel li.coverReelCard').first().boundingBox();
    await p.mouse.move(1,1); await p.waitForTimeout(400);
    await p.mouse.move(bb.x+bb.width/2, bb.y+bb.height/2,{steps:8}); await p.waitForTimeout(1200);
    await p.evaluate(async()=>{for(const v of document.querySelectorAll('video')){try{v.pause();v.currentTime=2.0;}catch{}} await new Promise(r=>setTimeout(r,320));});
    await p.addStyleTag({ content: FREEZE });
    await p.waitForTimeout(500);
    const base = await p.evaluate(()=>window.scrollY);
    const rows = [];
    for (const shift of [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]) {
      await p.evaluate(([b,s])=>window.scrollTo(0, b - s), [base, shift]);
      await p.waitForTimeout(200);
      const geo = await p.evaluate(()=>{const r=document.querySelector('.coverReel li.coverReelCard a.coverReelLink').getBoundingClientRect();
        return {x:r.x,y:r.y,w:r.width,h:r.height};});
      const A = (await p.screenshot()).toString('base64');
      await p.addStyleTag({ content: '.coverReelCard{visibility:hidden!important}' }); await p.waitForTimeout(280);
      const B = (await p.screenshot()).toString('base64');
      await p.evaluate(()=>{ const st=[...document.querySelectorAll('style')].filter(s=>s.textContent.includes('.coverReelCard{visibility:hidden'));
        st.forEach(s=>s.remove()); });
      await p.waitForTimeout(280);
      const r = await p.evaluate(async ([a,b,geo,dpr])=>{
        const load=async(b64)=>{const i=new Image();i.src='data:image/png;base64,'+b64;await i.decode();
          const cv=document.createElement('canvas');cv.width=i.width;cv.height=i.height;const g=cv.getContext('2d');g.drawImage(i,0,0);
          return {w:cv.width,h:cv.height,d:g.getImageData(0,0,cv.width,cv.height).data};};
        const A=await load(a),B=await load(b); const W=A.w,H=A.h;
        const Y=(d,o)=>0.2126*d[o]+0.7152*d[o+1]+0.0722*d[o+2];
        const bx0=Math.floor(geo.x*dpr)+Math.round(14*dpr), bx1=Math.ceil((geo.x+geo.w)*dpr)-Math.round(14*dpr);
        const by0=Math.floor(geo.y*dpr);
        const row=(py)=>{ if(py<0||py>=H) return {Y:null,ink:-1}; let n=0,s=0,c=0;
          for(let px=bx0;px<=bx1;px++){const o=(py*W+px)*4;const d=Math.abs(Y(A.d,o)-Y(B.d,o));s+=Y(A.d,o);c++;if(d>15)n++;}
          return {Y:+(s/c).toFixed(1), ink:n}; };
        return { above: row(by0-1), frac:+(geo.y*dpr % 1).toFixed(3) };
      }, [A,B,geo,1.25]);
      rows.push({shift, frac:r.frac, Y:r.above.Y, ink:r.above.ink});
    }
    console.log(`\n### ${port===3353?'STATION':'MAIN'} @320 @1.25 — row above frame (device row), shadow ON`);
    for (const x of rows) console.log(`  scroll -${String(x.shift).padStart(3)}px  topFrac=${x.frac}  Y=${String(x.Y).padStart(5)}  ink=${String(x.ink).padStart(3)}`);
    await c.close(); await browser.close();
  }
})();
