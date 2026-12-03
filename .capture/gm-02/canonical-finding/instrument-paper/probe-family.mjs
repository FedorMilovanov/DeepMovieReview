import { chromium } from "playwright-core";
import { writeFileSync } from "node:fs";
const PORT=process.argv[2]||"3225";
const ROUTES=[["truman","/films/the-truman-show"],["fast","/films/the-fast-and-the-furious"],
 ["methodology","/methodology"],["home","/"],["films","/films"],["six-lenses","/labs/six-lenses"]];
const br=await chromium.launch({executablePath:process.env.CHROME_BIN,args:["--no-sandbox"]});
const out={};
for(const [name,path] of ROUTES){
 const ctx=await br.newContext({viewport:{width:680,height:900}});
 const page=await ctx.newPage();
 await page.goto(`http://127.0.0.1:${PORT}${path}`,{waitUntil:"load"});
 await page.waitForTimeout(1400);
 await page.emulateMedia({media:"print"});
 await page.waitForTimeout(350);
 out[name]=await page.evaluate(()=>{
  const vis=el=>el.checkVisibility({checkVisibilityCSS:true,contentVisibilityAuto:true});
  const rows=[];
  for(const el of document.querySelectorAll("body *")){
   if(!vis(el))continue;
   const s=getComputedStyle(el); const mh=parseFloat(s.minHeight);
   if(!(mh>=100))continue;
   const b=el.getBoundingClientRect();
   if(b.height<100||b.width<80)continue;
   let top=Infinity,bot=-Infinity;
   for(const k of el.children){const kb=k.getBoundingClientRect(); if(kb.height<=0)continue;
     top=Math.min(top,kb.top);bot=Math.max(bot,kb.bottom);}
   const content=(bot>top)?bot-top:0;
   rows.push({cls:(el.className||"").toString().slice(0,40),tag:el.tagName,
     minH:s.minHeight,h:Math.round(b.height),content:Math.round(content),
     slack:Math.round(b.height-content)});
  }
  const by={};
  for(const r of rows){const k=r.cls.split(" ")[0]||r.tag; by[k]=by[k]||{n:0,h:0,slack:0,minH:r.minH};
    by[k].n++;by[k].h+=r.h;by[k].slack+=r.slack;}
  return by;
 });
 console.log(name, JSON.stringify(out[name]));
 await ctx.close();
}
writeFileSync("/tmp/w30/family-before.json",JSON.stringify(out,null,1));
await br.close();
