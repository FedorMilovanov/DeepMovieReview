import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
const rep=JSON.parse(readFileSync("/tmp/w28/design2.json","utf8"));
const NEEDLES={
 "relationship-observatory":["Shared dependence","Concealment","Confrontation","Costly honesty","Partial repair"],
 "scene-autopsy":["Blocked exit","Concealed letter","Reaction before answer","Closing distance"],
 "living-frame":["Depth mesh","Segmented planes","Lite static"],
 "six-lenses":["STORY","PEOPLE","RELATIONSHIPS","IDEAS","MORAL WORLD"],
 "moral-lens":["Open the frame","Examine the scene","Weigh the choice","Hold to inspect"],
 "narrative-permission":["Protective deception","Emotionally absent parenting","Status through peer cruelty","Casual dishonesty","Revenge as restoration"],
};
const PATHS={"living-frame":"/labs/living-frame","six-lenses":"/labs/six-lenses","moral-lens":"/labs/moral-lens",
 "narrative-permission":"/labs/narrative-permission","relationship-observatory":"/labs/relationship-observatory","scene-autopsy":"/labs/scene-autopsy"};
const br=await chromium.launch({executablePath:process.env.CHROME_BIN,args:["--no-sandbox"]});
for(const [name,needles] of Object.entries(NEEDLES)){
 const ctx=await br.newContext({viewport:{width:1280,height:900}});
 const page=await ctx.newPage();
 await page.goto(`http://127.0.0.1:3225${PATHS[name]}`,{waitUntil:"load"});
 await page.waitForTimeout(1100);
 await page.emulateMedia({media:"print"}); await page.waitForTimeout(600);
 const txt=()=>page.evaluate(()=>(document.body.innerText||"").replace(/\s+/g," "));
 const a=await txt();
 await page.addStyleTag({content:rep[name].css}); await page.waitForTimeout(500);
 const b=await txt();
 const hb=needles.filter(n=>a.includes(n)).length, ha=needles.filter(n=>b.includes(n)).length;
 console.log(`${name.padEnd(24)} entries on paper ${hb}/${needles.length} -> ${ha}/${needles.length}`);
 if(ha<needles.length)console.log("   missing:",needles.filter(n=>!b.includes(n)));
 await ctx.close();
}
await br.close();
