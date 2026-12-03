import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const PORT=process.argv[2]||"3225", TAG=process.argv[3]||"before";
mkdirSync("/tmp/w29/pdf",{recursive:true});
const ROUTES=[["truman","/films/the-truman-show"],["fast","/films/the-fast-and-the-furious"],
 ["pilot","/films/pilot-film"],["second","/films/second-fixture"],
 ["home","/"],["films","/films"],["methodology","/methodology"],["living-frame","/labs/living-frame"]];
const br=await chromium.launch({executablePath:process.env.CHROME_BIN,args:["--no-sandbox"]});
const out={};
for(const [name,path] of ROUTES){
 const ctx=await br.newContext({viewport:{width:1280,height:900}});
 const page=await ctx.newPage();
 const r=await page.goto(`http://127.0.0.1:${PORT}${path}`,{waitUntil:"load"});
 if(!r||r.status()>=400){ console.log(`${name}: HTTP ${r?r.status():"none"}`); await ctx.close(); continue; }
 await page.waitForTimeout(1500);
 await page.emulateMedia({media:"print"});
 await page.waitForTimeout(400);
 const m=await page.evaluate(()=>{
  const vis=el=>el.checkVisibility({checkVisibilityCSS:true,contentVisibilityAuto:true});
  const SKIP=new Set(["IMG","PICTURE","SVG","CANVAS","VIDEO","SOURCE"]);
  let frames=0,area=0,boxes=[];
  for(const el of document.querySelectorAll("body *")){
   if(SKIP.has(el.tagName)||!vis(el))continue;
   if((el.textContent||"").trim())continue;
   if(el.querySelector("img,picture,svg,canvas,video"))continue;
   const s=getComputedStyle(el);
   const bw=["borderTopWidth","borderRightWidth","borderBottomWidth","borderLeftWidth"].map(k=>parseFloat(s[k]));
   if(!bw.some(w=>w>0))continue;
   const b=el.getBoundingClientRect();
   if(b.width<40||b.height<40)continue;
   frames++; area+=Math.round(b.width*b.height);
   if(boxes.length<4)boxes.push({cls:(el.className||"").toString().slice(0,44),w:Math.round(b.width),h:Math.round(b.height)});
  }
  const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  let n,nodes=0,chars=0; const tokens=[];
  while((n=w.nextNode())){
   const t=(n.textContent||"").trim(); if(!t)continue;
   const p=n.parentElement; if(!p||!vis(p))continue;
   nodes++; chars+=t.length; tokens.push(...t.split(/\s+/).filter(Boolean));
  }
  const plate=document.querySelector(".filmEntryPlate");
  const hero=document.querySelector(".filmMediaFrameHero");
  const geo=el=>{ if(!el)return null; const b=el.getBoundingClientRect(); const s=getComputedStyle(el);
    return {w:Math.round(b.width),h:Math.round(b.height),pos:s.position,ar:s.aspectRatio,overflow:s.overflow}; };
  const copy=document.querySelector(".filmEntryPlateCopy");
  const meta=document.querySelector(".filmMediaFrameHero .frameMeta");
  return {textNodes:nodes,chars,tokens:tokens.length,emptyFrames:frames,emptyArea:area,boxes,
    plate:geo(plate),hero:geo(hero),
    copyPos:copy?getComputedStyle(copy).position:null,
    metaPos:meta?getComputedStyle(meta).position:null,
    ring:document.querySelector(".filmEntryPlateRing")?vis(document.querySelector(".filmEntryPlateRing")):null,
    shade:document.querySelector(".filmEntryPlateShade")?vis(document.querySelector(".filmEntryPlateShade")):null};
 });
 await page.pdf({path:`/tmp/w29/pdf/c-${TAG}-${name}.pdf`,format:"A4",printBackground:false});
 out[name]=m;
 console.log(`${name.padEnd(12)} nodes ${String(m.textNodes).padStart(4)} tokens ${String(m.tokens).padStart(5)} frames ${m.emptyFrames} area ${String(m.emptyArea).padStart(7)} copy ${m.copyPos} meta ${m.metaPos} ring ${m.ring}`);
 await ctx.close();
}
writeFileSync(`/tmp/w29/census-${TAG}.json`,JSON.stringify(out,null,1));
await br.close();
