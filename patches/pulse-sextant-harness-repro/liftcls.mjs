import { chromium } from '/home/user/DeepMovieReview/node_modules/playwright-core/index.mjs';
const [base, route, vwArg, delayArg] = process.argv.slice(2); const vw=Number(vwArg||390), delay=Number(delayArg||3000);
const browser = await chromium.launch({ executablePath: '/tmp/chromium', headless: true, args: ['--no-sandbox'] });
for (const scrollTo of [0, 1200]) {
  const ctx = await browser.newContext({ viewport:{width:vw,height:vw===390?844:900} });
  await ctx.route(/\/_next\/static\/chunks\/.*\.js/, async (r) => { await new Promise(res=>setTimeout(res, delay)); r.continue(); });
  await ctx.addInitScript(() => { window.__cls=0; window.__sh=[]; new PerformanceObserver(l=>{for(const e of l.getEntries()){ if(e.hadRecentInput) continue; window.__cls+=e.value; window.__sh.push({t:Math.round(e.startTime),v:+e.value.toFixed(4),s:(e.sources||[]).map(x=>{const n=x.node;const el=n&&n.nodeType===1?n:n&&n.parentElement;return el?el.tagName.toLowerCase()+'.'+String(el.className||'').split(' ')[0]:'?'}).slice(0,2)})}}).observe({type:'layout-shift',buffered:true}); });
  const p = await ctx.newPage(); await p.goto(base+route,{waitUntil:'commit'}); await p.waitForTimeout(600);
  await p.evaluate((y)=>{document.documentElement.style.scrollBehavior='auto';scrollTo(0,y)}, scrollTo);
  await p.waitForTimeout(delay+3000);
  const r = await p.evaluate(()=>({cls:+window.__cls.toFixed(4), sh:window.__sh.sort((a,b)=>b.v-a.v).slice(0,3), y:scrollY}));
  console.log(`vw=${vw} jsDelay=${delay}ms scrolledTo=${scrollTo} → scrollY=${r.y} CLS=${r.cls} ${JSON.stringify(r.sh)}`);
  await ctx.close();
}
await browser.close();
