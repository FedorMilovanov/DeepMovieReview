import { chromium as pw } from "/tmp/wt-r29/node_modules/playwright-core/index.mjs";
const U="http://127.0.0.1:3717/films/the-truman-show/article?spoilers=major";
const b=await pw.launch({executablePath:"/tmp/chromium",headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
const probe=()=>{
  const noJs=document.querySelector('nav.articleOutline[aria-label="Разделы статьи без JavaScript"]');
  const panel=document.querySelector(".readingOutlinePanel");
  const trigger=document.querySelector(".readingOutline");
  const vis=n=>{if(!n)return null;const cs=getComputedStyle(n);
    return {display:cs.display,height:Math.round(n.getBoundingClientRect().height),links:n.querySelectorAll("a").length};};
  return {noJsList:vis(noJs), panel:vis(panel), headerControl:vis(trigger),
    anyVisibleOutlineLinks:[...document.querySelectorAll('.articleOutline a')].filter(a=>a.getBoundingClientRect().height>0).length};
};
for(const [label,js] of [["scripting runs",true],["scripting disabled",false]]){
  const c=await b.newContext({viewport:{width:1440,height:900},javaScriptEnabled:js});
  const p=await c.newPage(); await p.goto(U,{waitUntil:"load"}); await p.waitForTimeout(2500);
  const screen=await p.evaluate(probe);
  await p.emulateMedia({media:"print"}); await p.waitForTimeout(400);
  const print=await p.evaluate(probe);
  console.log(label,JSON.stringify({screen,print},null,1));
  await c.close();
}
await b.close();
