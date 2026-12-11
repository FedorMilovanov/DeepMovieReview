const { chromium } = require('/tmp/bm/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath:'/tmp/chromium', args:['--no-sandbox'], env:{...process.env, LD_LIBRARY_PATH:'/tmp/al2023/lib'} });
  const c = await b.newContext({ viewport:{width:320,height:900}, deviceScaleFactor:1.25 });
  const p = await c.newPage();
  await p.goto('http://127.0.0.1:3350/', { waitUntil:'networkidle' }); await p.waitForTimeout(1300);
  for (let i=0;i<6;i++){ await p.evaluate(()=>{const li=document.querySelector('.coverReel li.coverReelCard');
    window.scrollTo(0,li.getBoundingClientRect().top+scrollY-(innerHeight-li.offsetHeight)/2);}); await p.waitForTimeout(360); }
  const link = p.locator('.coverReel li.coverReelCard a.coverReelLink').first();
  // mouse is parked far away, so any ring change must come from :focus-visible, not hover
  await p.mouse.move(1,1); await p.waitForTimeout(400);
  await link.focus(); await p.waitForTimeout(900);
  const st = await p.evaluate(()=>{ const a=document.querySelector('.coverReel li.coverReelCard a.coverReelLink');
    return { active: document.activeElement===a, fv: a.matches(':focus-visible'), hov: a.matches(':hover'),
      transform: getComputedStyle(a).transform.slice(0,22), shadow: getComputedStyle(a).boxShadow.slice(0,34),
      outline: getComputedStyle(a).outlineStyle+' '+getComputedStyle(a).outlineWidth, outlineOffset: getComputedStyle(a).outlineOffset }; });
  console.log(JSON.stringify(st));
  await c.close(); await b.close();
})();
