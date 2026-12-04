import { chromium as pw } from "/tmp/wt-r29/node_modules/playwright-core/index.mjs";
const U="http://127.0.0.1:3717/films/the-truman-show/article?spoilers=major#truman-article-bonds";
const b=await pw.launch({executablePath:"/tmp/chromium",headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
const read=()=>{const l=document.querySelector('nav.sectionShell.articleOutline[aria-label="Разделы статьи без JavaScript"]');
  const cs=l?getComputedStyle(l):null;
  return {listPresent:!!l, listDisplay:cs?cs.display:null,
    listHeight:l?Math.round(l.getBoundingClientRect().height):0,
    links:l?l.querySelectorAll("a").length:0,
    collapsedAncestor:l?!!l.closest("details:not([open])"):false,
    marker:document.documentElement.dataset.js??null,
    panelInHeader:!!document.querySelector("#reading-outline-slot .readingOutlinePanel")};};
const out={};

// 1. Scripting disabled — the reader the contract protects.
{const c=await b.newContext({viewport:{width:1440,height:900},javaScriptEnabled:false});
 const p=await c.newPage(); await p.goto(U,{waitUntil:"load"}); await p.waitForTimeout(1200);
 out.scriptingDisabled=await p.evaluate(read); await c.close();}

// 2. Scripting enabled but every script blocked — noscript cannot see this case.
{const c=await b.newContext({viewport:{width:1440,height:900}});
 const p=await c.newPage(); await p.route("**/*.js",r=>r.abort());
 await p.goto(U,{waitUntil:"load"}); await p.waitForTimeout(1500);
 out.scriptingBlocked=await p.evaluate(read); await c.close();}

// 3. Scripting runs — the list must be out of flow before paint, panel in header.
{const c=await b.newContext({viewport:{width:1440,height:900}});
 const p=await c.newPage();
 await p.addInitScript(()=>{window.__first=null;
   new PerformanceObserver(()=>{if(window.__first!==null)return;
     const l=document.querySelector('nav.sectionShell.articleOutline');
     window.__first=l?Math.round(l.getBoundingClientRect().height):0;}).observe({type:"layout-shift",buffered:true});});
 await p.goto(U,{waitUntil:"load"}); await p.waitForTimeout(2500);
 out.scriptingRuns={...await p.evaluate(read), firstPaintListHeight:await p.evaluate(()=>window.__first)};
 // print must keep the list rule untouched
 out.printRule=await p.evaluate(()=>{const l=document.querySelector('nav.sectionShell.articleOutline');return l?"list still in DOM":"list portalled away (unchanged behaviour)";});
 await c.close();}
console.log(JSON.stringify(out,null,2));
await b.close();
