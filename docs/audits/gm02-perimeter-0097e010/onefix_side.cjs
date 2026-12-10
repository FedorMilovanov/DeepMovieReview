const { chromium } = require('/tmp/bm/node_modules/playwright-core');
const ARGS = ['--no-sandbox','--autoplay-policy=no-user-gesture-required'];
const FIX = '.coverReelLink{-webkit-backface-visibility:visible!important;backface-visibility:visible!important}';
(async () => {
  for (const mode of ['as-is','one-property fix']) {
    const browser = await chromium.launch({ executablePath:'/tmp/chromium', args: ARGS, env:{...process.env, LD_LIBRARY_PATH:'/tmp/al2023/lib'} });
    const c = await browser.newContext({ viewport:{width:384,height:900}, deviceScaleFactor:1.25 });
    const p = await c.newPage();
    await p.goto('http://127.0.0.1:3350/', { waitUntil:'networkidle' }); await p.waitForTimeout(1400);
    for (let i=0;i<6;i++){ await p.evaluate(()=>{const li=document.querySelector('.coverReel li.coverReelCard');
      window.scrollTo(0,li.getBoundingClientRect().top+scrollY-(innerHeight-li.offsetHeight)/2);}); await p.waitForTimeout(360); }
    if (mode!=='as-is') await p.addStyleTag({ content: FIX });
    const before = await p.evaluate(()=>{const a=document.querySelector('.coverReel li.coverReelCard a.coverReelLink');
      const pos=a.querySelector('.coverReelPoster').getBoundingClientRect(); const r=a.getBoundingClientRect();
      return {cardY:+r.y.toFixed(2), posterW:+pos.width.toFixed(2), posterX:+pos.x.toFixed(2)};});
    const bb = await p.locator('.coverReel li.coverReelCard').first().boundingBox();
    await p.mouse.move(bb.x+bb.width/2, bb.y+bb.height/2,{steps:8}); await p.waitForTimeout(1400);
    const after = await p.evaluate(()=>{const a=document.querySelector('.coverReel li.coverReelCard a.coverReelLink');
      const pos=a.querySelector('.coverReelPoster').getBoundingClientRect(); const r=a.getBoundingClientRect();
      const cs=getComputedStyle(a.querySelector('.coverReelPoster'));
      return {cardY:+r.y.toFixed(2), posterW:+pos.width.toFixed(2), posterX:+pos.x.toFixed(2), posterTf:cs.transform,
        ring:getComputedStyle(a).boxShadow.slice(0,34)};});
    console.log(`${mode.padEnd(17)} rest: cardY=${before.cardY} posterW=${before.posterW} | hover: cardY=${after.cardY} (lift=${(before.cardY-after.cardY).toFixed(2)}px) posterW=${after.posterW} scale=${(after.posterW/before.posterW).toFixed(4)} posterTf=${after.posterTf} ring=${after.ring}`);
    await c.close(); await browser.close();
  }
})();
