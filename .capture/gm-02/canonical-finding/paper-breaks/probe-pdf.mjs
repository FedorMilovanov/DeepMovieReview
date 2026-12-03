import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
const PORT=process.argv[2]||"3225", TAG=process.argv[3]||"before";
mkdirSync("/tmp/w31/pdf",{recursive:true});
const ROUTES=[["truman","/films/the-truman-show"],["making","/films/the-truman-show/making"],
 ["fast","/films/the-fast-and-the-furious"],["pilot","/films/pilot-film"],
 ["methodology","/methodology"],["home","/"],["films","/films"],
 ["living-frame","/labs/living-frame"],["six-lenses","/labs/six-lenses"],
 ["moral-lens","/labs/moral-lens"],["scene-autopsy","/labs/scene-autopsy"],
 ["narrative","/labs/narrative-permission"],["observatory","/labs/relationship-observatory"]];
const br=await chromium.launch({executablePath:process.env.CHROME_BIN,args:["--no-sandbox"]});
for(const [name,path] of ROUTES){
 const ctx=await br.newContext({viewport:{width:1280,height:900}});
 const page=await ctx.newPage();
 const r=await page.goto(`http://127.0.0.1:${PORT}${path}`,{waitUntil:"load"});
 if(!r||r.status()>=400){ console.log(`${name}: HTTP ${r?r.status():"none"}`); await ctx.close(); continue; }
 await page.waitForTimeout(1600);
 await page.emulateMedia({media:"print"});
 await page.waitForTimeout(400);
 await page.pdf({path:`/tmp/w31/pdf/${TAG}-${name}.pdf`,format:"A4",printBackground:false});
 console.log(`${name}: pdf written`);
 await ctx.close();
}
await br.close();
