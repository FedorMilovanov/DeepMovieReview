import { chromium } from "playwright-core";
const br=await chromium.launch({executablePath:process.env.CHROME_BIN,args:["--no-sandbox"]});
const page=await br.newPage({viewport:{width:1280,height:900}});
await page.goto(`http://127.0.0.1:${process.argv[2]||"3242"}/films/the-truman-show`,{waitUntil:"load"});
await page.waitForTimeout(1500);
await page.emulateMedia({media:"print"});
await page.waitForTimeout(400);
console.log(JSON.stringify(await page.evaluate(()=>{
 const out=[];
 const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
 let n;
 while((n=w.nextNode())){
  const t=(n.textContent||"").trim();
  if(!/^Иллюстрация$/i.test(t))continue;
  const p=n.parentElement; const s=getComputedStyle(p); const r=p.getBoundingClientRect();
  const chain=[]; for(let e=p;e&&e!==document.body;e=e.parentElement) chain.push(e.tagName+"."+(e.className||"").toString().split(" ")[0]);
  out.push({text:t.slice(0,60),pos:s.position,color:s.color,bg:s.backgroundColor,
    fs:s.fontSize,box:[Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)],chain:chain.slice(0,10)});
 }
 return out;
}),null,1));
await br.close();
