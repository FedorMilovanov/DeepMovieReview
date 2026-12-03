import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
const PORT=process.argv[2]||"3225", TAG=process.argv[3]||"before";
mkdirSync(`/tmp/w29/pdf`,{recursive:true});
const ROUTES=[["truman","/films/the-truman-show"],["kitchen","/films/the-truman-show/study/kitchen"],
              ["making","/films/the-truman-show/making"],["article","/films/the-truman-show/article"],["fast","/films/the-fast-and-the-furious"],["pilot","/films/pilot-film"],["second","/films/second-fixture"]];
const br=await chromium.launch({executablePath:process.env.CHROME_BIN,args:["--no-sandbox"]});
for(const [name,path] of ROUTES){
 const ctx=await br.newContext({viewport:{width:1280,height:900}});
 const page=await ctx.newPage();
 const resp=await page.goto(`http://127.0.0.1:${PORT}${path}`,{waitUntil:"load"});
 if(!resp||resp.status()>=400){ console.log(`${name}: HTTP ${resp?resp.status():"none"} — skipped`); await ctx.close(); continue; }
 await page.waitForTimeout(1600);
 await page.emulateMedia({media:"print"});
 await page.waitForTimeout(400);
 await page.pdf({path:`/tmp/w29/pdf/${TAG}-${name}.pdf`,format:"A4",printBackground:false});
 // Same layout, no ink: -webkit-text-fill-color paints nothing but leaves
 // `color` (and therefore currentColor borders) alone.
 await page.addStyleTag({content:"*{-webkit-text-fill-color:transparent !important;text-shadow:none !important}"});
 await page.waitForTimeout(300);
 await page.pdf({path:`/tmp/w29/pdf/${TAG}-${name}-noink.pdf`,format:"A4",printBackground:false});
 console.log(`${name}: pair written`);
 await ctx.close();
}
await br.close();
