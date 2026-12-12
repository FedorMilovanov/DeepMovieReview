const { chromium } = require('/tmp/bm/node_modules/playwright-core');
const F = '*,*::before,*::after{animation-play-state:paused!important;transition:none!important}';
async function run(port, w, state, tag) {
  const browser = await chromium.launch({ executablePath:'/tmp/chromium', args:['--no-sandbox'], env:{...process.env, LD_LIBRARY_PATH:'/tmp/al2023/lib'} });
  const c = await browser.newContext({ viewport:{width:w,height:900}, deviceScaleFactor:1.25 });
  const p = await c.newPage();
  await p.goto(`http://127.0.0.1:${port}/`, { waitUntil:'networkidle' }); await p.waitForTimeout(1400);
  for (let i=0;i<6;i++){ await p.evaluate(()=>{const li=document.querySelector('.coverReel li.coverReelCard');
    window.scrollTo(0,li.getBoundingClientRect().top+scrollY-(innerHeight-li.offsetHeight)/2);}); await p.waitForTimeout(360); }
  const bb = await p.locator('.coverReel li.coverReelCard').first().boundingBox();
  if (state==='hover') await p.mouse.move(bb.x+bb.width/2, bb.y+bb.height/2,{steps:8});
  else if (state==='focus') await p.locator('.coverReel li.coverReelCard a.coverReelLink').first().focus();
  else await p.mouse.move(1,1);
  await p.waitForTimeout(1100);
  await p.evaluate(async()=>{for(const v of document.querySelectorAll('video')){try{v.pause();v.currentTime=2.0;}catch{}} await new Promise(r=>setTimeout(r,320));});
  await p.addStyleTag({ content: F });
  await p.waitForTimeout(460);
  const geo = await p.evaluate(()=>{const a=document.querySelector('.coverReel li.coverReelCard a.coverReelLink');
    const r=a.getBoundingClientRect(); const cs=getComputedStyle(a);
    const vp=a.querySelector('.coverReelMediaViewport');
    return {x:r.x,y:r.y,w:r.width,bottom:r.bottom,dpr:devicePixelRatio,
      linkClip:cs.clipPath, vpClip: vp?getComputedStyle(vp).clipPath:'-', bf:cs.backfaceVisibility,
      outline:cs.outlineStyle+' '+cs.outlineWidth, fv:a.matches(':focus-visible')};});
  const A = (await p.screenshot()).toString('base64');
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
    const col=(px)=>{let n=0;for(let py=by0+20;py<=by1-20;py++){const o=(py*W+px)*4;if(Math.abs(Y(A.d,o)-Y(B.d,o))>15)n++;}return n;};
    const row=(py)=>{let n=0;for(let px=bx0+18;px<=bx1-18;px++){const o=(py*W+px)*4;if(Math.abs(Y(A.d,o)-Y(B.d,o))>15)n++;}return n;};
    let outside=0;
    for (let py=by0-14; py<=by1+14; py++) for (let px=bx0-14; px<=bx1+14; px++) {
      if (px<0||py<0||px>=W||py>=H) continue;
      const o=(py*W+px)*4; if (Math.abs(Y(A.d,o)-Y(B.d,o))>15 && (px<bx0||px>bx1||py<by0||py>by1)) outside++; }
    return {L:col(bx0-1),R:col(bx1+1),T:row(by0-1),B:row(by1+1),outside};
  }, [A,B,geo]);
  console.log(`${tag.padEnd(13)} w=${w} ${state.padEnd(5)} linkClip=${geo.linkClip} vpClip=${geo.vpClip} | L:${String(r.L).padStart(3)} R:${String(r.R).padStart(3)} T:${String(r.T).padStart(3)} B:${String(r.B).padStart(3)} | px outside box (focus ring): ${r.outside}`);
  await c.close(); await browser.close();
}
(async()=>{ for (const w of [320,486]) for (const st of ['hover','focus']) { await run(3350,w,st,'main'); await run(3353,w,st,'STATION'); } })();
