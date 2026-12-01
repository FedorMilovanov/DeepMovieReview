import { chromium as pw } from "/tmp/wt-r29/node_modules/playwright-core/index.mjs";
const b=await pw.launch({executablePath:"/tmp/chromium",headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
const ctx=await b.newContext({viewport:{width:1440,height:900}});
const p=await ctx.newPage();
await p.goto("http://127.0.0.1:3921/films/the-truman-show?spoilers=minor#truman-article-method-1",{waitUntil:"load"});
await p.waitForTimeout(2500);
const before=await p.evaluate(()=>{const n=document.getElementById("truman-article-method-1");
  return {top:Math.round(n.getBoundingClientRect().top),y:Math.round(scrollY),text:n.innerText.slice(0,40)};});
await p.evaluate(()=>{const a=[...document.querySelectorAll("a")].find(x=>x.getAttribute("href")==="/films/the-truman-show?spoilers=full"&&/Полный разбор/.test(x.textContent||""));a.click();});
await p.waitForTimeout(4000);
const after=await p.evaluate(()=>{const n=document.getElementById("truman-article-method-1");
  return {url:location.search+location.hash,top:n?Math.round(n.getBoundingClientRect().top):null,y:Math.round(scrollY),text:n?n.innerText.slice(0,40):null};});
console.log(JSON.stringify({before,after,paragraphPresent:!!after.text,sameParagraph:before.text===after.text,
  scrollDelta:after.y-before.y,landedNear:after.top!==null&&Math.abs(after.top)<100},null,1));
await b.close();
