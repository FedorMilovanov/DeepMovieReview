import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
const OUT="/tmp/w31/screen"; mkdirSync(OUT,{recursive:true});
const ROUTES=[["truman","/films/the-truman-show"],["fast","/films/the-fast-and-the-furious"],
 ["pilot","/films/pilot-film"],["second","/films/second-fixture"],["methodology","/methodology"],
 ["home","/"],["films","/films"],
 ["observatory","/labs/relationship-observatory"],["six-lenses","/six-lenses"]];
const br=await chromium.launch({executablePath:process.env.CHROME_BIN,args:["--no-sandbox","--force-prefers-reduced-motion"]});
for(const [port,side] of [[process.argv[2]||"3225","a"],[process.argv[3]||"3244","b"]]){
 for(const [name,path] of ROUTES) for(const w of [390,1440]){
  const ctx=await br.newContext({viewport:{width:w,height:900},deviceScaleFactor:1,reducedMotion:"reduce"});
  const page=await ctx.newPage();
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto(`http://127.0.0.1:${port}${path}`,{waitUntil:"load"});
  await page.waitForTimeout(2000);
  await page.evaluate(`window.scrollTo({top:0,behavior:"instant"})`);
  await page.waitForTimeout(700);
  await page.screenshot({path:`${OUT}/w31-${name}-${w}-${side}.png`});
  await ctx.close();
 }
}
console.log("shots done");
await br.close();
