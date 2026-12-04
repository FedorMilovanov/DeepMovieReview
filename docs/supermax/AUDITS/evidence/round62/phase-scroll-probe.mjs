// R62 — фаза без трансформа: дробная прокрутка окна меняет растровую фазу,
// не создавая композитного слоя (translateY может сам менять растеризацию).
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PNG } from "/home/user/DeepMovieReview/node_modules/pngjs/lib/png.js";
import { chromium } from "/tmp/wt-iris/node_modules/playwright-core/index.mjs";
const SAT = 24, dpr = 1.25;
const out = process.env.DMR_PROBE_DIR ?? mkdtempSync(join(tmpdir(), "dmr-probe-")); mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: "/tmp/chromium", headless: true, args: ["--no-sandbox"] });
const rowStats = (png, y) => { let s = 0; const c = new Set();
  for (let x = 0; x < png.width; x++) { const i = (png.width*y+x)<<2; const r=png.data[i],g=png.data[i+1],b=png.data[i+2];
    c.add((r<<16)|(g<<8)|b); if (Math.max(r,g,b)-Math.min(r,g,b) > SAT) s++; }
  return { y, saturated: s, distinctRgb: c.size }; };
const rows = [];
for (const width of [1440, 820]) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: dpr, colorScheme: "dark" });
  const page = await ctx.newPage();
  await page.goto("http://127.0.0.1:3919/", { waitUntil: "load" });
  await page.waitForTimeout(2200);
  await page.locator(".coverReelTrack").scrollIntoViewIfNeeded();
  await page.mouse.move(2, 2); await page.waitForTimeout(700);
  await page.locator(".coverReelLink").first().hover(); await page.waitForTimeout(900);
  const baseY = await page.evaluate(() => window.scrollY);
  for (const delta of [0, 0.2, 0.4, 0.6, 0.8]) {
    await page.evaluate(([y, d]) => window.scrollTo(0, y + d), [baseY, delta]);
    await page.waitForTimeout(450);
    const g = await page.evaluate(() => { const l = document.querySelector(".coverReelLink"), b = l.getBoundingClientRect();
      return { bottom:+b.bottom.toFixed(4), left:+b.left.toFixed(2), width:+b.width.toFixed(2), scrollY:+window.scrollY.toFixed(3),
        posterBottom:+document.querySelector(".coverReelPoster").getBoundingClientRect().bottom.toFixed(4) }; });
    const phase = +((g.bottom*dpr)%1).toFixed(4);
    const clipTop = Math.max(0, g.bottom-12);
    const full = PNG.sync.read(await page.screenshot());
    const x0=Math.round(g.left*dpr), y0=Math.round(clipTop*dpr);
    const w=Math.min(Math.round(g.width*dpr), full.width-x0), h=Math.min(Math.round(24*dpr), full.height-y0);
    if (w<=0||h<=0) { rows.push({width,delta,unmeasured:true}); continue; }
    const crop=new PNG({width:w,height:h}); PNG.bitblt(full,crop,x0,y0,w,h,0,0);
    const fo=Math.ceil((g.bottom-clipTop)*dpr);
    const prof=[]; for(let y=Math.max(0,fo-3);y<Math.min(h,fo+6);y++) prof.push({...rowStats(crop,y),position:y<fo?"inside":y===fo?"FIRST_OUTSIDE":"below"});
    const worst=Math.max(...prof.filter(p=>p.position!=="inside").map(p=>p.saturated));
    const f=`${out}/${width}-scroll${String(delta).replace(".","_")}.png`; writeFileSync(f,PNG.sync.write(crop));
    rows.push({width,deltaCss:delta,scrollY:g.scrollY,cardBottomCss:g.bottom,phase,firstOutsideRow:fo,worstOutsideSaturated:worst,overhang:+(g.posterBottom-g.bottom).toFixed(3),profile:prof,file:f});
    console.log(`${width} scroll+${delta}: phase=${phase} worstOutsideSat=${worst} overhang=${(g.posterBottom-g.bottom).toFixed(3)}`);
  }
  await ctx.close();
}
await browser.close();
writeFileSync(join(out, "r62-phase-scroll.json"), JSON.stringify({head:"9bd677f524057f7c9a8a88f325ce4b49a1e846f5",dpr,saturationThreshold:SAT,rows},null,2)+"\n");
