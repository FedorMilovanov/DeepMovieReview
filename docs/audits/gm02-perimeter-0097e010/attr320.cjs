const { chromium } = require('/tmp/bm/node_modules/playwright-core');
const ARGS = ['--no-sandbox','--autoplay-policy=no-user-gesture-required'];
const F = '*,*::before,*::after{animation-play-state:paused!important;transition:none!important}';
const V = {
  'as-is': F,
  'media hidden, ring kept': F + '.coverReelPoster,.coverReelVideo,.coverReelScrim{visibility:hidden!important}',
  'ring removed, media kept': F + '.coverReelLink{box-shadow:none!important;outline:none!important}',
  'both removed': F + '.coverReelPoster,.coverReelVideo,.coverReelScrim{visibility:hidden!important}.coverReelLink{box-shadow:none!important;outline:none!important}',
};
(async () => {
  for (const [label, css] of Object.entries(V))
  for (const port of [3350, 3353]) {
    const browser = await chromium.launch({ executablePath:'/tmp/chromium', args: ARGS, env:{...process.env, LD_LIBRARY_PATH:'/tmp/al2023/lib'} });
    const bctx = await browser.newContext({ viewport:{width:320,height:900}, deviceScaleFactor:1.25 });
    const p = await bctx.newPage();
    await p.goto(`http://127.0.0.1:${port}/`, { waitUntil:'networkidle' }); await p.waitForTimeout(1400);
    for (let i=0;i<6;i++){ await p.evaluate(()=>{const li=document.querySelector('.coverReel li.coverReelCard');
      window.scrollTo(0,li.getBoundingClientRect().top+scrollY-(innerHeight-li.offsetHeight)/2);}); await p.waitForTimeout(380); }
    const bb = await p.locator('.coverReel li.coverReelCard').first().boundingBox();
    await p.mouse.move(1,1); await p.waitForTimeout(450);
    await p.mouse.move(bb.x+bb.width/2, bb.y+bb.height/2,{steps:10}); await p.waitForTimeout(1300);
    await p.addStyleTag({ content: css });
    await p.evaluate(async()=>{for(const v of document.querySelectorAll('video')){try{v.pause();v.currentTime=2.0;}catch{}} await new Promise(r=>setTimeout(r,300));});
    await p.waitForTimeout(600);
    const geo = await p.evaluate(()=>{const r=document.querySelector('.coverReel li.coverReelCard a.coverReelLink').getBoundingClientRect();
      return {x:r.x,y:r.y,w:r.width,bottom:r.bottom};});
    const A = (await p.screenshot()).toString('base64');
    await p.addStyleTag({ content: '.coverReelCard{visibility:hidden!important}' }); await p.waitForTimeout(320);
    const B = (await p.screenshot()).toString('base64');
    const r = await p.evaluate(async ([a,b,geo,dpr])=>{
      const load=async(b64)=>{const i=new Image();i.src='data:image/png;base64,'+b64;await i.decode();
        const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const g=c.getContext('2d');g.drawImage(i,0,0);
        return {w:c.width,d:g.getImageData(0,0,c.width,c.height).data};};
      const A=await load(a),B=await load(b); const W=A.w;
      const Y=(d,o)=>0.2126*d[o]+0.7152*d[o+1]+0.0722*d[o+2];
      const by0=Math.floor(geo.y*dpr);
      const bx0=Math.floor(geo.x*dpr)+12, bx1=Math.ceil((geo.x+geo.w)*dpr)-12;
      const out=[];
      for(let py=by0-2;py<=by0-1;py++){let n=0,s=0,c=0;
        for(let px=bx0;px<=bx1;px++){const o=(py*W+px)*4;const d=Math.abs(Y(A.d,o)-Y(B.d,o));s+=Y(A.d,o);c++;if(d>15)n++;}
        out.push(`rel${py-by0}:Y${(s/c).toFixed(1)}/ink${n}`);}
      return out.join(' ');
    }, [A,B,geo,1.25]);
    console.log(`${label.padEnd(26)} ${port===3353?'STATION':'MAIN   '} | ${r}`);
    await bctx.close(); await browser.close();
  }
})();
