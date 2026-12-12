const { chromium } = require('/tmp/bm/node_modules/playwright-core');
// scope: does clip-path kill the outline for hover/focus in ALL widths, and is the SCREENSHOT of the
// focused card visibly missing its ring? Also check whether focus ring survives with overflow variant.
(async () => {
  for (const [port, tag] of [[3350,'main'],[3353,'clip variant']]) {
    for (const w of [320, 486, 820]) {
      const browser = await chromium.launch({ executablePath:'/tmp/chromium', args:['--no-sandbox'], env:{...process.env, LD_LIBRARY_PATH:'/tmp/al2023/lib'} });
      const c = await browser.newContext({ viewport:{width:w,height:900}, deviceScaleFactor:1.25 });
      const p = await c.newPage();
      await p.goto(`http://127.0.0.1:${port}/`, { waitUntil:'networkidle' }); await p.waitForTimeout(1300);
      for (let i=0;i<6;i++){ await p.evaluate(()=>{const li=document.querySelector('.coverReel li.coverReelCard');
        window.scrollTo(0,li.getBoundingClientRect().top+scrollY-(innerHeight-li.offsetHeight)/2);}); await p.waitForTimeout(340); }
      await p.mouse.move(1,1); await p.waitForTimeout(250);
      await p.locator('.coverReel li.coverReelCard a.coverReelLink').first().focus();
      await p.waitForTimeout(800);
      const geo = await p.evaluate(()=>{const r=document.querySelector('.coverReel li.coverReelCard a.coverReelLink').getBoundingClientRect();
        return {x:r.x,y:r.y,w:r.width,bottom:r.bottom,dpr:devicePixelRatio};});
      // sample the outline band: 3px outside the box, at mid-height on the left edge
      const A = (await p.screenshot()).toString('base64');
      await p.addStyleTag({ content: '.coverReelCard{visibility:hidden!important}' }); await p.waitForTimeout(300);
      const B = (await p.screenshot()).toString('base64');
      const r = await p.evaluate(async ([a,b,geo])=>{
        const dpr=geo.dpr;
        const load=async(b64)=>{const i=new Image();i.src='data:image/png;base64,'+b64;await i.decode();
          const cv=document.createElement('canvas');cv.width=i.width;cv.height=i.height;const g=cv.getContext('2d');g.drawImage(i,0,0);
          return {w:cv.width,h:cv.height,d:g.getImageData(0,0,cv.width,cv.height).data};};
        const A=await load(a),B=await load(b); const W=A.w;
        const Y=(d,o)=>0.2126*d[o]+0.7152*d[o+1]+0.0722*d[o+2];
        const bx0=Math.floor(geo.x*dpr), by0=Math.floor(geo.y*dpr), by1=Math.ceil(geo.bottom*dpr);
        const mid=Math.round((by0+by1)/2);
        // walk left from the edge: find the first column with a bright gold-ish pixel
        const cols=[];
        for (let dx=-8; dx<=0; dx++){ const px=bx0+dx; const o=(mid*W+px)*4;
          cols.push(`${dx}:${Math.round(Math.abs(Y(A.d,o)-Y(B.d,o)))}`); }
        return cols.join(' ');
      }, [A,B,geo]);
      console.log(`:${port} ${tag.padEnd(12)} w=${w} left-edge deltas | ${r}`);
      await c.close(); await browser.close();
    }
  }
})();
