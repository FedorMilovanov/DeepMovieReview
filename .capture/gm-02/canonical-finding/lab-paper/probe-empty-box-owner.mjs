import { chromium } from "playwright-core";
const br=await chromium.launch({executablePath:process.env.CHROME_BIN,args:["--no-sandbox"]});
for(const [name,path] of [["truman","/films/the-truman-show"],["methodology","/methodology"],["making","/films/the-truman-show/making"]]){
 const ctx=await br.newContext({viewport:{width:1280,height:900}});
 const page=await ctx.newPage();
 await page.goto(`http://127.0.0.1:3225${path}`,{waitUntil:"load"});
 await page.waitForTimeout(1200);
 await page.emulateMedia({media:"print"}); await page.waitForTimeout(700);
 const m=await page.evaluate(()=>{
  const vis=el=>el.checkVisibility({checkVisibilityCSS:true,contentVisibilityAuto:true});
  const out=[];
  for(const el of document.querySelectorAll("body *")){
   if(!vis(el))continue;const r=el.getBoundingClientRect();
   if(r.width<80||r.height<80)continue;
   if((el.innerText||"").trim()||el.querySelectorAll("img,picture,svg,canvas,video").length)continue;
   const cs=getComputedStyle(el);
   if(!(parseFloat(cs.borderTopWidth)>0||parseFloat(cs.borderLeftWidth)>0||cs.backgroundColor!=="rgba(0, 0, 0, 0)"))continue;
   const chain=[];let p=el;
   for(let i=0;i<5&&p;i++){chain.push(p.tagName.toLowerCase()+"."+((p.className||"").toString().split(" ").filter(Boolean).slice(0,2).join(".")));p=p.parentElement;}
   out.push({size:`${r.width.toFixed(0)}x${r.height.toFixed(0)}`,bg:cs.backgroundColor,border:cs.borderTopColor,chain:chain.slice(0,4)});
  }
  return out.sort((a,b)=>parseInt(b.size)*1-parseInt(a.size)*1);
 });
 console.log(`--- ${name} ---`);
 for(const o of m) console.log(`  ${o.size.padEnd(11)} bg=${o.bg.padEnd(22)} ${o.chain.join(" < ")}`);
 await ctx.close();
}
await br.close();
