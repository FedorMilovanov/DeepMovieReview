const { chromium } = require('/tmp/bm/node_modules/playwright-core');
// The clip-path variant puts clip-path on .coverReelLink itself. clip-path clips the element's
// OWN outline too, so keyboard focus may lose its 2px ring. Measure where the outline lands.
(async () => {
  for (const port of [3350, 3353]) {
    const browser = await chromium.launch({ executablePath:'/tmp/chromium', args:['--no-sandbox'], env:{...process.env, LD_LIBRARY_PATH:'/tmp/al2023/lib'} });
    const c = await browser.newContext({ viewport:{width:820,height:900}, deviceScaleFactor:1.25 });
    const p = await c.newPage();
    await p.goto(`http://127.0.0.1:${port}/`, { waitUntil:'networkidle' }); await p.waitForTimeout(1400);
    for (let i=0;i<6;i++){ await p.evaluate(()=>{const li=document.querySelector('.coverReel li.coverReelCard');
      window.scrollTo(0,li.getBoundingClientRect().top+scrollY-(innerHeight-li.offsetHeight)/2);}); await p.waitForTimeout(360); }
    await p.mouse.move(1,1); await p.waitForTimeout(300);
    await p.locator('.coverReel li.coverReelCard a.coverReelLink').first().focus();
    await p.waitForTimeout(900);
    const geo = await p.evaluate(()=>{const a=document.querySelector('.coverReel li.coverReelCard a.coverReelLink');
      const r=a.getBoundingClientRect(); const cs=getComputedStyle(a);
      return {x:r.x,y:r.y,w:r.width,bottom:r.bottom,dpr:devicePixelRatio,fv:a.matches(':focus-visible'),
        outline:cs.outlineStyle+' '+cs.outlineWidth+' '+cs.outlineColor, offset:cs.outlineOffset, clip:cs.clipPath};});
    const A = (await p.screenshot()).toString('base64');
    // hide only the card's media/background, keep outline: check if any gold pixels exist outside the box
    await p.addStyleTag({ content: '.coverReelCard{visibility:hidden!important}' }); await p.waitForTimeout(320);
    const B = (await p.screenshot()).toString('base64');
    const r = await p.evaluate(async ([a,b,geo])=>{
      const dpr=geo.dpr;
      const load=async(b64)=>{const i=new Image();i.src='data:image/png;base64,'+b64;await i.decode();
        const cv=document.createElement('canvas');cv.width=i.width;cv.height=i.height;const g=cv.getContext('2d');g.drawImage(i,0,0);
        return {w:cv.width,h:cv.height,d:g.getImageData(0,0,cv.width,cv.height).data};};
      const A=await load(a),B=await load(b); const W=A.w,H=A.h;
      const Y=(d,o)=>0.2126*d[o]+0.7152*d[o+1]+0.0722*d[o+2];
      const bx0=Math.floor(geo.x*dpr), bx1=Math.ceil((geo.x+geo.w)*dpr);
      const by0=Math.floor(geo.y*dpr), by1=Math.ceil(geo.bottom*dpr);
      // count changed pixels OUTSIDE the box (that is where an outline at offset 3px would be)
      let outside=0, inside=0;
      for (let py=by0-14; py<=by1+14; py++) for (let px=bx0-14; px<=bx1+14; px++) {
        if (px<0||py<0||px>=W||py>=H) continue;
        const o=(py*W+px)*4; const d=Math.abs(Y(A.d,o)-Y(B.d,o));
        const out = px<bx0||px>bx1||py<by0||py>by1;
        if (d>15) { if(out) outside++; else inside++; } }
      return {outside, inside};
    }, [A,B,geo]);
    console.log(`:${port} ${port===3353?'CLIP VARIANT':'main        '} fv=${geo.fv} outline=${geo.outline} offset=${geo.offset} clip=${geo.clip} | changed px outside box: ${r.outside}, inside: ${r.inside}`);
    await c.close(); await browser.close();
  }
})();
