import { chromium as pw } from "/tmp/wt-r29/node_modules/playwright-core/index.mjs";
const B="http://127.0.0.1:3921";
const b=await pw.launch({executablePath:"/tmp/chromium",headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
const out=[];
const ctx=await b.newContext({viewport:{width:1440,height:900}});

// 1. Old article deep link must survive the 308 and land on its paragraph.
for (const [label,url,target] of [
  ["old article anchor","/films/the-truman-show/article?spoilers=ending#truman-article-bonds","truman-article-bonds"],
  ["unified anchor","/films/the-truman-show?spoilers=ending#truman-article-bonds","truman-article-bonds"],
]) {
  const p=await ctx.newPage();
  await p.goto(B+url,{waitUntil:"load"}); await p.waitForTimeout(2500);
  const r=await p.evaluate((id)=>{const n=document.getElementById(id);
    return {finalUrl:location.pathname+location.search+location.hash, exists:!!n,
      top:n?Math.round(n.getBoundingClientRect().top):null,
      visible:n?getComputedStyle(n).display!=="none":false};},target);
  out.push({test:label,...r}); await p.close();
}

// 2. Old dossier anchor must be reachable inside the collapsed appendix.
{
  const p=await ctx.newPage();
  await p.goto(B+"/films/the-truman-show?spoilers=ending#truman-mod-biblical",{waitUntil:"load"});
  await p.waitForTimeout(2500);
  const r=await p.evaluate(()=>{const n=document.getElementById("truman-mod-biblical");
    const d=document.getElementById("film-evidence-appendix");
    return {exists:!!n, appendixOpen:d?d.open:null,
      top:n?Math.round(n.getBoundingClientRect().top):null,
      insideAppendix:!!(n&&d&&d.contains(n))};});
  out.push({test:"old dossier anchor",...r}); await p.close();
}

// 3. Spoiler gate: NONE must not expose the ending text.
{
  const p=await ctx.newPage();
  await p.goto(B+"/films/the-truman-show",{waitUntil:"load"}); await p.waitForTimeout(2000);
  const r=await p.evaluate(()=>({endingSection:!!document.getElementById("truman-article-biblical"),
    bodyChars:document.body.innerText.length}));
  out.push({test:"spoiler NONE gate",...r}); await p.close();
}
console.log(JSON.stringify(out,null,2));
await b.close();
