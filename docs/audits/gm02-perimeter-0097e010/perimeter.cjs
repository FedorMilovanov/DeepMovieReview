const { chromium } = require('/tmp/bm/node_modules/playwright-core');
const ARGS = ['--no-sandbox','--autoplay-policy=no-user-gesture-required'];
// FREEZE is mandatory: unfrozen animated background gives a 67-level noise floor and fake ink.
const FREEZE = '*,*::before,*::after{animation-play-state:paused!important;transition:none!important}';
const CTRL = {
  'as-is': '',
  'NO CLIP (positive control)': '.coverReelLink{overflow:visible!important}.coverReelMediaViewport{overflow:visible!important;clip-path:none!important;contain:none!important;border-radius:0!important}',
  'NO CLIP + zoom 1.3': '.coverReelLink{overflow:visible!important}.coverReelMediaViewport{overflow:visible!important;clip-path:none!important;contain:none!important;border-radius:0!important}.coverReelMediaContent{transform:scale(1.3)!important}',
};
async function run(port, w, dpr, state, css) {
  const browser = await chromium.launch({ executablePath:'/tmp/chromium', args: ARGS, env:{...process.env, LD_LIBRARY_PATH:'/tmp/al2023/lib'} });
  const bctx = await browser.newContext({ viewport:{width:w,height:900}, deviceScaleFactor:dpr });
  const p = await bctx.newPage();
  await p.goto(`http://127.0.0.1:${port}/`, { waitUntil:'networkidle' }); await p.waitForTimeout(1400);
  for (let i=0;i<6;i++){ await p.evaluate(()=>{const li=document.querySelector('.coverReel li.coverReelCard');
    window.scrollTo(0,li.getBoundingClientRect().top+scrollY-(innerHeight-li.offsetHeight)/2);}); await p.waitForTimeout(380); }
  const bb = await p.locator('.coverReel li.coverReelCard').first().boundingBox();
  await p.mouse.move(1,1); await p.waitForTimeout(500);
  if (state==='hover'){ await p.mouse.move(bb.x+bb.width/2, bb.y+bb.height/2,{steps:10}); await p.waitForTimeout(1200); }
  await p.addStyleTag({ content: FREEZE });
  // ALL videos must be stopped, not just the first one: the carousel mounts several and any
  // still-playing one lifts the A/A2 noise floor to ~45-75 and invalidates the row diffs.
  await p.evaluate(async()=>{for(const v of document.querySelectorAll('video')){try{v.pause();v.currentTime=2.0;}catch{}} await new Promise(r=>setTimeout(r,320));});
  await p.waitForTimeout(700);
  if (css) { await p.addStyleTag({ content: css }); await p.waitForTimeout(400); }
  const geo = await p.evaluate(()=>{const r=document.querySelector('.coverReel li.coverReelCard a.coverReelLink').getBoundingClientRect();
    return {x:r.x,y:r.y,w:r.width,h:r.height};});
  const A = (await p.screenshot()).toString('base64');
  const A2 = (await p.screenshot()).toString('base64');           // A/A2 -> noise floor
  await p.addStyleTag({ content: '.coverReelCard{visibility:hidden!important}' }); await p.waitForTimeout(300);
  const B = (await p.screenshot()).toString('base64');
  const out = await p.evaluate(async ([a,a2,b,geo,dpr])=>{
    const load=async(b64)=>{const i=new Image();i.src='data:image/png;base64,'+b64;await i.decode();
      const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const g=c.getContext('2d');g.drawImage(i,0,0);
      return {w:c.width,h:c.height,d:g.getImageData(0,0,c.width,c.height).data};};
    const A=await load(a),A2=await load(a2),B=await load(b); const W=A.w,H=A.h;
    const Y=(d,o)=>0.2126*d[o]+0.7152*d[o+1]+0.0722*d[o+2];
    let noise=0; for(let i=0;i<A2.d.length;i+=4){const dd=Math.abs(Y(A.d,i)-Y(A2.d,i)); if(dd>noise) noise=dd;}
    const L=geo.x*dpr, T=geo.y*dpr, Rt=(geo.x+geo.w)*dpr, Bt=(geo.y+geo.h)*dpr;
    const bx0=Math.floor(L), bx1=Math.ceil(Rt), by0=Math.floor(T), by1=Math.ceil(Bt);
    const inset=10*dpr; // ignore 10 CSS px near the corners horizontally (visual, not tolerance to the leak itself)
    const side={};
    const count=(pred)=>{let n=0,big=0,sumA=0,sumB=0,cnt=0,maxd=0;
      for(let py=0;py<H;py++)for(let px=0;px<W;px++){ if(!pred(px,py)) continue; const o=(py*W+px)*4;
        const ya=Y(A.d,o), yb=Y(B.d,o); const d=Math.abs(ya-yb); sumA+=ya; sumB+=yb; cnt++; if(d>maxd)maxd=d;
        if(d>15){n++; if(Math.abs(ya-yb)>15)big++;} }
      return {n,meanA:+(sumA/cnt).toFixed(1),meanB:+(sumB/cnt).toFixed(1),max:Math.round(maxd)};};
    side.top    = count((px,py)=>py<by0 && py>=by0-2 && px>=bx0+inset && px<=bx1-inset);
    side.bottom = count((px,py)=>py>by1 && py<=by1+2 && px>=bx0+inset && px<=bx1-inset);
    side.left   = count((px,py)=>px<bx0 && px>=bx0-2 && py>=by0+inset && py<=by1-inset);
    side.right  = count((px,py)=>px>bx1 && px<=bx1+2 && py>=by0+inset && py<=by1-inset);
    const total = side.top.n+side.bottom.n+side.left.n+side.right.n;
    return { noise:Math.round(noise), side, total, box:[bx0,by0,bx1,by1], frac:[+(L%1).toFixed(3),+(T%1).toFixed(3),+(Rt%1).toFixed(3),+(Bt%1).toFixed(3)] };
  }, [A,A2,B,geo,dpr]);
  await bctx.close(); await browser.close();
  return out;
}
(async () => {
  const mode = process.argv[2] || 'main';
  const widths = (process.argv[3]||'320,390,819,820,821,1024,1280,1440').split(',').map(Number);
  const states = (process.argv[4]||'rest,hover').split(',');
  if (mode==='control') {
    for (const port of [3350,3353]) for (const [label,css] of Object.entries(CTRL)) {
      const r = await run(port, 820, 1.25, 'hover', css);
      console.log(`${port===3353?'STATION':'MAIN   '} control "${label}" @820 noise=${r.noise} total=${r.total} ` +
        ['top','bottom','left','right'].map(s=>`${s}:${r.side[s].n}(${r.side[s].meanA}/${r.side[s].meanB})`).join(' '));
    }
    return;
  }
  for (const port of [3350,3353]) for (const w of widths) for (const st of states) {
    const r = await run(port, w, 1.25, st, '');
    console.log(`${port===3353?'STATION':'MAIN   '} ${String(w).padStart(4)}@1.25 ${st.padEnd(5)} noise=${r.noise} LEAK=${String(r.total).padStart(3)} | ` +
      ['top','bottom','left','right'].map(s=>`${s[0]}:${String(r.side[s].n).padStart(2)} Y${r.side[s].meanA}/${r.side[s].meanB}`).join(' ') + ` | frac ${r.frac.join('/')}`);
  }
})();
