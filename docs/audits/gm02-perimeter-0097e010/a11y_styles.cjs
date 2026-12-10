const { chromium } = require('/tmp/bm/node_modules/playwright-core');
const ARGS = ['--no-sandbox','--autoplay-policy=no-user-gesture-required'];
(async () => {
  for (const [label, opts] of [['prefers-reduced-motion: reduce', { reducedMotion:'reduce' }], ['forced-colors: active', { forcedColors:'active' }]]) {
    for (const port of [3350, 3353]) {
      const browser = await chromium.launch({ executablePath:'/tmp/chromium', args: ARGS, env:{...process.env, LD_LIBRARY_PATH:'/tmp/al2023/lib'} });
      const bctx = await browser.newContext({ viewport:{width:820,height:900}, deviceScaleFactor:1.25, ...opts });
      const p = await bctx.newPage();
      await p.goto(`http://127.0.0.1:${port}/`, { waitUntil:'networkidle' }); await p.waitForTimeout(1500);
      for (let i=0;i<6;i++){ await p.evaluate(()=>{const li=document.querySelector('.coverReel li.coverReelCard');
        window.scrollTo(0,li.getBoundingClientRect().top+scrollY-(innerHeight-li.offsetHeight)/2);}); await p.waitForTimeout(380); }
      const out = await p.evaluate(()=>{
        const a = document.querySelector('.coverReel li.coverReelCard a.coverReelLink');
        const vp = a.querySelector('.coverReelMediaViewport') || a;
        const c = a.querySelector('.coverReelMediaContent') || a;
        const cs = getComputedStyle(c), vs = getComputedStyle(vp), as = getComputedStyle(a);
        return { mediaQueryRM: matchMedia('(prefers-reduced-motion: reduce)').matches,
                 mediaQueryFC: matchMedia('(forced-colors: active)').matches,
                 contentTransform: cs.transform, contentTransition: cs.transitionDuration,
                 vpClip: vs.clipPath, vpRadius: vs.borderRadius, vpOverflow: vs.overflow,
                 linkShadow: as.boxShadow.slice(0,50), linkOutline: as.outlineStyle,
                 focusRing: (()=>{ a.focus(); const f=getComputedStyle(a); return f.outlineStyle+' '+f.outlineWidth+' '+f.outlineColor; })() };
      });
      console.log(`${label.padEnd(28)} :${port} rm=${out.mediaQueryRM} fc=${out.mediaQueryFC} content.transform=${out.contentTransform} dur=${out.contentTransition} vp.clip=${out.vpClip} radius=${out.vpRadius} overflow=${out.vpOverflow} shadow=${out.linkShadow} | focus: ${out.focusRing}`);
      await bctx.close(); await browser.close();
    }
  }
})();
