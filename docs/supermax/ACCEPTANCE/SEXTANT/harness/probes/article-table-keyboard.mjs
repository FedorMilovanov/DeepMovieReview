// Exact-build reader table characterization; runs against BASE_URL with an installed Playwright.
// CHROME_BIN and PLAYWRIGHT_MODULE must point to local binaries; JSONL written to stdout.
import { pathToFileURL } from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const base=process.env.BASE_URL||'http://127.0.0.1:4148', out=process.env.SCREEN_DIR;
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage']});
console.log(JSON.stringify({browser:browser.version(),base,probe:'article-table-keyboard'}));
for(const [width,js] of [[320,false],[320,true],[335,true],[340,true],[345,true],[350,false],[350,true],[360,true],[390,true]]) {
 const context=await browser.newContext({viewport:{width,height:844},javaScriptEnabled:js,reducedMotion:'reduce'}), page=await context.newPage();
 const errors=[];page.on('pageerror',e=>errors.push(String(e))); let response;
 try {
  response=await page.goto(`${base}/films/the-truman-show/article?spoilers=full`,{waitUntil:'load'});
  for(const id of ['truman-article-craft-windows','truman-article-corrections']) {const d=page.locator(`#${id}`); if(!await d.evaluate(e=>e.open)){await d.locator(':scope > summary').focus();await page.keyboard.press('Enter')} if(!await d.evaluate(e=>e.open))throw Error(`${id} not open`)}
  const figures=page.locator('.articleTableFigure'), results=[];
  for(let i=0;i<await figures.count();i++) {
   const figure=figures.nth(i), viewport=figure.locator('.articleTableViewport');await viewport.scrollIntoViewIfNeeded();await viewport.focus();
   const focused=await viewport.evaluate(e=>document.activeElement===e && e.matches(':focus-visible'));
   const sample=()=>viewport.evaluate(el=>{
    const v=el.getBoundingClientRect(), rows=[...el.querySelectorAll('tbody tr')], first=rows[0].querySelector('th[scope="row"]'), r=first.getBoundingClientRect(), sticky=getComputedStyle(first).position==='sticky';
    const cells=rows.flatMap((row,ri)=>{const header=row.querySelector('th[scope="row"]'), h=header.getBoundingClientRect(), left=sticky?Math.max(v.left,h.right):v.left;
     return [...row.querySelectorAll(':scope > td')].map((cell,ci)=>{const w=document.createTreeWalker(cell,NodeFilter.SHOW_TEXT), rects=[];while(w.nextNode()){if(!w.currentNode.textContent.trim())continue;const range=document.createRange();range.selectNodeContents(w.currentNode);rects.push(...[...range.getClientRects()].filter(r=>r.width>0&&r.height>0))};return {id:`${ri}:${ci}`,visible:rects.length>0&&rects.every(r=>r.left>=left-1&&r.right<=v.right+1)}})});
    return {scrollLeft:el.scrollLeft,max:el.scrollWidth-el.clientWidth,viewportWidth:v.width,viewLeft:v.left,viewRight:v.right,headerLeft:r.left,headerRight:r.right,headerPosition:getComputedStyle(first).position,headerFullyInside:r.left>=v.left-1&&r.right<=v.right+1,cells};
   });
   const history=[await sample()]; for(let n=0;n<30 && history.at(-1).scrollLeft<history.at(-1).max-1;n++){await page.keyboard.press('ArrowRight');await page.waitForTimeout(250);let s=await sample();history.push(s);if(n>1&&Math.abs(s.scrollLeft-history.at(-2).scrollLeft)<.1)break}
   const seen=new Set(history.flatMap(s=>s.cells.filter(c=>c.visible).map(c=>c.id))),all=history[0].cells.map(c=>c.id);
   if(out && i===0 && [320,350].includes(width)&&js)await page.screenshot({path:`${out}/table-${width}-end.png`});
   results.push({figure:i,caption:await figure.locator('figcaption').innerText(),focusVisible:focused,initial:history[0],end:history.at(-1),samples:history.length,allCellsSeen:all.filter(id=>seen.has(id)).length,totalCells:all.length,missing:all.filter(id=>!seen.has(id))});
  }
  console.log(JSON.stringify({width,js,status:response.status(),errors,results}));
 }catch(e){console.log(JSON.stringify({width,js,status:response?.status(),errors,error:String(e)}));process.exitCode=1}
 await context.close();
}
await browser.close();
