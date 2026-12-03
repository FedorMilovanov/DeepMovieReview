import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const PORT=process.argv[2]||"3225", TAG=process.argv[3]||"before";
mkdirSync("/tmp/w30/pdf",{recursive:true});
// A4 content width: 210mm - 2*15mm margin = 180mm = 680.3 CSS px at 96dpi.
const W=680;
const ROUTES=[["truman","/films/the-truman-show"],["fast","/films/the-fast-and-the-furious"],
 ["pilot","/films/pilot-film"],["second","/films/second-fixture"],["methodology","/methodology"],
 ["home","/"],["films","/films"]];
const br=await chromium.launch({executablePath:process.env.CHROME_BIN,args:["--no-sandbox"]});
const out={};
for(const [name,path] of ROUTES){
 const ctx=await br.newContext({viewport:{width:W,height:900}});
 const page=await ctx.newPage();
 await page.goto(`http://127.0.0.1:${PORT}${path}`,{waitUntil:"load"});
 await page.waitForTimeout(1500);
 await page.emulateMedia({media:"print"});
 await page.waitForTimeout(400);
 const m=await page.evaluate(()=>{
  const vis=el=>el.checkVisibility({checkVisibilityCSS:true,contentVisibilityAuto:true});
  const grids=[];
  for(const g of document.querySelectorAll(".meaningGrid")){
   if(!vis(g))continue;
   const gs=getComputedStyle(g); const gb=g.getBoundingClientRect();
   // group cells into rows by their top edge, then take the union of content per row
   const rows=new Map();
   for(const c of g.children){
    const b=c.getBoundingClientRect(); const key=Math.round(b.top);
    let top=Infinity,bot=-Infinity;
    for(const k of c.children){ const kb=k.getBoundingClientRect(); if(kb.height<=0)continue;
      top=Math.min(top,kb.top); bot=Math.max(bot,kb.bottom); }
    const content=(bot>top)?bot-top:0;
    const r=rows.get(key)||{h:0,content:0,cells:0};
    r.h=Math.max(r.h,b.height); r.content=Math.max(r.content,content); r.cells++;
    rows.set(key,r);
   }
   const rowList=[...rows.values()];
   const contentH=rowList.reduce((a,r)=>a+r.content,0);
   grids.push({display:gs.display,cols:gs.gridTemplateColumns,
     w:Math.round(gb.width),h:Math.round(gb.height),hMm:+(gb.height*25.4/96).toFixed(1),
     rows:rowList.length,cells:g.children.length,
     contentH:Math.round(contentH),slack:Math.round(gb.height-contentH),
     minH:getComputedStyle(g.children[0]).minHeight,
     pad:getComputedStyle(g.children[0]).padding,
     labels:[...g.children].map(c=>(c.querySelector("span")?.textContent||"").trim())});
   }
  return {grids};
 });
 await page.pdf({path:`/tmp/w30/pdf/p-${TAG}-${name}.pdf`,format:"A4",printBackground:false});
 out[name]=m;
 const h=m.grids.reduce((a,g)=>a+g.h,0), sl=m.grids.reduce((a,g)=>a+g.slack,0);
 const mm=m.grids.reduce((a,g)=>a+g.hMm,0);
 console.log(`${name.padEnd(12)} grids ${m.grids.length} cells ${m.grids.reduce((a,g)=>a+g.cells,0)} height ${String(h).padStart(4)}px / ${mm.toFixed(1)}mm slack ${String(sl).padStart(4)}px`);
 for(const g of m.grids) console.log(`   ${g.display} cols="${g.cols.slice(0,34)}" rows ${g.rows} h ${g.h} content ${g.contentH} minH ${g.minH} pad ${g.pad} [${g.labels.join(", ")}]`);
 await ctx.close();
}
writeFileSync(`/tmp/w30/grid2-${TAG}.json`,JSON.stringify(out,null,1));
await br.close();
