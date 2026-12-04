import { chromium as pw } from "/tmp/wt-r29/node_modules/playwright-core/index.mjs";
const U="http://127.0.0.1:3717/films/the-truman-show/article?spoilers=major#truman-article-bonds";
const b=await pw.launch({executablePath:"/tmp/chromium",headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
for(const rate of [1,4,8,12]){
  const times=[];
  for(let i=0;i<3;i++){
    const c=await b.newContext({viewport:{width:1440,height:900}});
    const p=await c.newPage(); const s=await c.newCDPSession(p);
    await s.send("Emulation.setCPUThrottlingRate",{rate});
    await p.addInitScript(()=>{window.__slotAt=null;
      const t=setInterval(()=>{const el=document.getElementById("reading-outline-slot");
        if(el&&el.childElementCount){window.__slotAt=Math.round(performance.now());clearInterval(t);}},16);});
    await p.goto(U,{waitUntil:"load"}); await p.waitForTimeout(6000);
    times.push(await p.evaluate(()=>window.__slotAt)); await c.close();
  }
  console.log(`rate ${rate}x slot filled at ms: ${JSON.stringify(times)}`);
}
await b.close();
