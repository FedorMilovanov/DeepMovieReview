const { chromium } = require('/tmp/bm/node_modules/playwright-core');
const ARGS = ['--no-sandbox','--autoplay-policy=no-user-gesture-required'];
const FREEZE = '*,*::before,*::after{animation-play-state:paused!important;transition:none!important}';
(async () => {
  for (let rep = 1; rep <= 3; rep++) {
    for (const port of [3350, 3353]) {
      const browser = await chromium.launch({ executablePath:'/tmp/chromium', args: ARGS, env:{...process.env, LD_LIBRARY_PATH:'/tmp/al2023/lib'} });
      const bctx = await browser.newContext({ viewport:{width:320,height:900}, deviceScaleFactor:1.25 });
      const p = await bctx.newPage();
      await p.goto(`http://127.0.0.1:${port}/`, { waitUntil:'networkidle' }); await p.waitForTimeout(1400);
      for (let i=0;i<6;i++){ await p.evaluate(()=>{const li=document.querySelector('.coverReel li.coverReelCard');
        window.scrollTo(0,li.getBoundingClientRect().top+scrollY-(innerHeight-li.offsetHeight)/2);}); await p.waitForTimeout(380); }
      const bb = await p.locator('.coverReel li.coverReelCard').first().boundingBox();
      await p.mouse.move(1,1); await p.waitForTimeout(500);
      await p.mouse.move(bb.x+bb.width/2, bb.y+bb.height/2, { steps:10 }); await p.waitForTimeout(1300);
      await p.addStyleTag({ content: FREEZE });
      await p.evaluate(async()=>{for(const v of document.querySelectorAll('video')){try{v.pause();v.currentTime=2.0;}catch{}} await new Promise(r=>setTimeout(r,320));});
      await p.waitForTimeout(700);
      const geo = await p.evaluate(()=>{const r=document.querySelector('.coverReel li.coverReelCard a.coverReelLink').getBoundingClientRect();
        return {x:r.x,y:r.y,w:r.width,h:r.height, bottom:r.bottom};});
      const A = (await p.screenshot()).toString('base64');
      await p.addStyleTag({ content: '.coverReelCard{visibility:hidden!important}' }); await p.waitForTimeout(320);
      const B = (await p.screenshot()).toString('base64');
      const r = await p.evaluate(async ([a,b,geo,dpr])=>{
        const load=async(b64)=>{const i=new Image();i.src='data:image/png;base64,'+b64;await i.decode();
          const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const g=c.getContext('2d');g.drawImage(i,0,0);
          return {w:c.width,h:c.height,d:g.getImageData(0,0,c.width,c.height).data};};
        const A=await load(a),B=await load(b); const W=A.w,H=A.h;
        const Y=(d,o)=>0.2126*d[o]+0.7152*d[o+1]+0.0722*d[o+2];
        const by0=Math.floor(geo.y*dpr), by1=Math.ceil(geo.bottom*dpr);
        const bx0=Math.floor(geo.x*dpr)+Math.round(10*dpr), bx1=Math.ceil((geo.x+geo.w)*dpr)-Math.round(10*dpr);
        const rows=[];
        for(let py=by0-3;py<=by0+1;py++){ let n=0,s=0,c=0,maxd=0;
          for(let px=bx0;px<=bx1;px++){ const o=(py*W+px)*4; const ya=Y(A.d,o),yb=Y(B.d,o); s+=ya;c++;
            const d=Math.abs(ya-yb); if(d>maxd)maxd=d; if(d>15)n++; }
          rows.push({py, rel:py-by0, Y:+(s/c).toFixed(1), ink:n, max:Math.round(maxd)}); }
        return { rows, box:[bx0,by0,bx1,by1], frac:+(geo.y*dpr%1).toFixed(3) };
      }, [A,B,geo,1.25]);
      // what sits on that row
      const el = await p.evaluate(([geo]) => { const out=[];
        const y = geo.y - 0.2; const x = geo.x + geo.w/2;
        const e = document.elementFromPoint(x, y);
        out.push({ y, el: e ? (e.className||e.tagName).toString().slice(0,40) : 'null' });
        const e2 = document.elementFromPoint(x, geo.y + 1);
        out.push({ y: geo.y+1, el: e2 ? (e2.className||e2.tagName).toString().slice(0,40) : 'null' });
        return out; }, [geo]);
      console.log(`rep${rep} ${port===3353?'STATION':'MAIN   '} boxY=${geo.y.toFixed(2)} frac=${r.frac} | ` +
        r.rows.map(x=>`rel${x.rel}:Y${x.Y}/ink${x.ink}/max${x.max}`).join(' ') + ' | ' + JSON.stringify(el));
      await bctx.close(); await browser.close();
    }
  }
})();
