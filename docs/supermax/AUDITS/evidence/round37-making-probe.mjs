import { chromium as pw } from "/tmp/wt-r29/node_modules/playwright-core/index.mjs";
const b=await pw.launch({executablePath:"/tmp/chromium",headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
const c=await b.newContext({viewport:{width:1440,height:900}});
const p=await c.newPage();
await p.goto("http://127.0.0.1:3717/films/the-truman-show/making",{waitUntil:"load"});
for(const t of [1500,4500,6000]){
  await p.waitForTimeout(t===1500?1500:t-(t===4500?1500:4500));
  console.log(t+"ms", JSON.stringify(await p.evaluate(()=>({
    marker:document.documentElement.dataset.js??null,
    slot:!!document.getElementById("reading-outline-slot"),
    slotFilled:!!document.getElementById("reading-outline-slot")?.childElementCount,
    noJsList:!!document.querySelector('nav.sectionShell.articleOutline'),
    listH:(()=>{const l=document.querySelector('nav.sectionShell.articleOutline');return l?Math.round(l.getBoundingClientRect().height):null})(),
    sourcesTop:(()=>{const s=document.getElementById("production-sources");return s?Math.round(s.getBoundingClientRect().top):null})(),
  }))));
}
await b.close();
