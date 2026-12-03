import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
const OUT="/tmp/w28/screen"; mkdirSync(OUT,{recursive:true});
const ROUTES=[["living-frame","/labs/living-frame"],["six-lenses","/labs/six-lenses"],["moral-lens","/labs/moral-lens"],
 ["narrative-permission","/labs/narrative-permission"],["relationship-observatory","/labs/relationship-observatory"],
 ["scene-autopsy","/labs/scene-autopsy"],["home","/"],["truman","/films/the-truman-show"]];
const br=await chromium.launch({executablePath:process.env.CHROME_BIN,args:["--no-sandbox"]});
for(const [port,side] of [[process.argv[2]||"3225","a"],[process.argv[3]||"3240","b"]]){
 for(const [name,path] of ROUTES) for(const w of [390,1440]){
  const ctx=await br.newContext({viewport:{width:w,height:900},deviceScaleFactor:1,reducedMotion:"reduce"});
  const page=await ctx.newPage();
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto(`http://127.0.0.1:${port}${path}`,{waitUntil:"load"});
  await page.waitForTimeout(1800);
  await page.evaluate(`window.scrollTo({top:0,behavior:"instant"})`);
  await page.waitForTimeout(600);
  await page.screenshot({path:`${OUT}/rm-${name}-${w}-${side}.png`});
  await ctx.close();
 }
}
console.log("shots done");
await br.close();
