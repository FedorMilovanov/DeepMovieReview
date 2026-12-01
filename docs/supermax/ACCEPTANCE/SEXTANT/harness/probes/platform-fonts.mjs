// Read Chromium platform fonts used for actual text; document.fonts.check is not proof of donor availability.
// Usage: BROWSER_DIR=<prefix> node platform-fonts.mjs <base-url> <label>
import path from 'node:path';import{pathToFileURL}from'node:url';
const [input,label]=process.argv.slice(2),root=process.env.BROWSER_DIR;if(!root||!input||!label)throw Error('BROWSER_DIR, URL, label required');const pkg=path.join(root,'node_modules'),base=input.replace(/\/$/,'');
const {chromium}=await import(pathToFileURL(path.join(pkg,'playwright-core/index.mjs')).href);const {default:C}=await import(pathToFileURL(path.join(pkg,'@sparticuz/chromium/build/index.js')).href);
const browser=await chromium.launch({executablePath:await C.executablePath(),headless:true,args:['--no-sandbox']});console.log(JSON.stringify({kind:'metadata',label,browser:browser.version(),note:'CDP platform fonts for actual rendered nodes; single Chromium environment.'}));
try{for(const [width,height] of [[390,844],[768,1024]])for(const mode of ['woff2-aborted','woff2-normal']){
 const ctx=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});let intercepted=0;
 try{if(mode==='woff2-aborted')await ctx.route('**/*.woff2',async r=>{intercepted++;await r.abort('blockedbyclient').catch(()=>{});});
  const page=await ctx.newPage();const response=await page.goto(`${base}/films/the-truman-show/article?spoilers=full`,{waitUntil:'load'});await page.evaluate(()=>document.fonts.ready);
  const session=await ctx.newCDPSession(page);await session.send('DOM.enable');await session.send('CSS.enable');const {root:doc}=await session.send('DOM.getDocument');
  const nodes=[];
  for(const selector of ['h1.articleTitle','p.articleParagraph','.articleSection h2']){
   const {nodeId}=await session.send('DOM.querySelector',{nodeId:doc.nodeId,selector});if(!nodeId){nodes.push({selector,missing:true});continue;}
   await page.locator(selector).first().scrollIntoViewIfNeeded(); const fonts=await session.send('CSS.getPlatformFontsForNode',{nodeId});
   const detail=await page.locator(selector).first().evaluate(e=>({text:e.textContent.trim().slice(0,80),cssFamily:getComputedStyle(e).fontFamily,fontSize:getComputedStyle(e).fontSize}));nodes.push({selector,...detail,fonts:fonts.fonts});
  }
  const faces=await page.evaluate(()=>[...document.fonts].filter(f=>/Inter|Oswald/.test(f.family)).map(f=>({family:f.family,status:f.status})));console.log(JSON.stringify({label,width,height,mode,status:response.status(),intercepted,nodes,faces}));
 }catch(e){console.log(JSON.stringify({label,width,height,mode,intercepted,error:String(e)}));}finally{await ctx.close();}
}}finally{await browser.close();}
