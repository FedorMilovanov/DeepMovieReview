import { chromium } from "playwright-core";
import { writeFileSync } from "node:fs";
const PORT=process.argv[2]||"3244", TAG=process.argv[3]||"after";
const ROUTES=["/films/the-truman-show","/films/the-fast-and-the-furious","/films/pilot-film","/films/second-fixture","/methodology","/","/films","/labs/relationship-observatory","/labs/six-lenses","/labs/living-frame"];
const br=await chromium.launch({executablePath:process.env.CHROME_BIN,args:["--no-sandbox"]});
const rows=[];
for(const width of [390,1440]) for(const route of ROUTES){
 const ctx=await br.newContext({viewport:{width,height:900},forcedColors:"active",colorScheme:"dark"});
 const page=await ctx.newPage();
 await page.emulateMedia({forcedColors:"active",colorScheme:"dark"});
 await page.goto(`http://127.0.0.1:${PORT}${route}`,{waitUntil:"load"});
 await page.waitForTimeout(1200);
 const m=await page.evaluate(()=>{
  const vis=el=>el.checkVisibility({checkVisibilityCSS:true,contentVisibilityAuto:true});
  const cs=el=>getComputedStyle(el);
  let noShape=0;
  for(const el of document.querySelectorAll("button,input,select,[role=button]")){
   if(!vis(el))continue;const s=cs(el);
   const hasBorder=parseFloat(s.borderTopWidth)>0||parseFloat(s.borderBottomWidth)>0;
   if(!hasBorder&&s.backgroundColor==="rgba(0, 0, 0, 0)")noShape++;
  }
  return {noShape,canvas:cs(document.body).backgroundColor,
    buttons:[...document.querySelectorAll("main button")].filter(vis).length};
 });
 // focus ring walk
 let stops=0,noRing=0;
 for(let i=0;i<26;i++){
  await page.keyboard.press("Tab"); await page.waitForTimeout(60);
  const r=await page.evaluate(()=>{
   const a=document.activeElement; if(!a||a===document.body)return null;
   if(a.closest(".siteHeader")||a.classList.contains("skipLink"))return {skip:true};
   const s=getComputedStyle(a);
   const ring=(s.outlineStyle!=="none"&&parseFloat(s.outlineWidth)>0)||s.boxShadow!=="none";
   return {skip:false,ring,key:a.tagName+"."+(a.className||"").toString().slice(0,20)+(a.textContent||"").trim().slice(0,14)};
  });
  if(!r||r.skip)continue; stops++; if(!r.ring)noRing++;
 }
 rows.push({width,route,...m,focusStops:stops,noRing});
 console.log(`${String(width).padStart(4)} ${route.padEnd(30)} shapeless ${m.noShape} buttons ${String(m.buttons).padStart(2)} focus ${stops} noRing ${noRing}`);
 await ctx.close();
}
writeFileSync(`/tmp/w32/fc-${TAG}.json`,JSON.stringify(rows,null,1));
await br.close();
