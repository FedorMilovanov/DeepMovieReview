/* Same-source production SSR/Chromium DOM comparison; isolated local servers only.
 * BASE_URL, PATCHED_URL, CHROMIUM_PATH, PROJECT_ROOT, OUTPUT_FILE required. */
const assert=require('node:assert/strict');
const {createRequire}=require('node:module');
const {resolve}=require('node:path');
const {writeFileSync}=require('node:fs');
const {chromium}=createRequire(resolve(process.env.PROJECT_ROOT,'package.json'))('playwright-core');
const {BASE_URL,PATCHED_URL,CHROMIUM_PATH,OUTPUT_FILE}=process.env;
if(!BASE_URL||!PATCHED_URL||!CHROMIUM_PATH||!OUTPUT_FILE)throw new Error('missing configuration');
(async()=>{
 const browser=await chromium.launch({executablePath:CHROMIUM_PATH,headless:true,args:['--no-sandbox']});
 const result={browser:browser.version(),entries:{}};
 try{
  for(const [name,base] of [['base',BASE_URL],['patched',PATCHED_URL]]){
   const ctx=await browser.newContext({javaScriptEnabled:false}),p=await ctx.newPage();
   let response=await p.goto(`${base}/films/the-truman-show/article?spoilers=full`,{waitUntil:'load'});assert.equal(response.status(),200);
   const article=await p.locator('figure.articleIllustration').evaluateAll(fs=>fs.map(f=>({id:f.id,caption:f.querySelector('figcaption')?.textContent??null,alt:f.querySelector('img')?.alt??null,src:f.querySelector('img')?.getAttribute('src')??null})));
   const bodyMarkers=await p.evaluate(()=>['она играет для зала, которого в комнате нет','который построил город, держит его жителя','Рисунок, не кадр из фильма'].map(s=>({text:s,present:document.body.innerText.includes(s)})));
   response=await p.goto(`${base}/films/the-truman-show/study/kitchen?spoilers=full`,{waitUntil:'load'});assert.equal(response.status(),200);
   const illustration=await p.locator('figure.studyStage').evaluate(f=>({kind:f.dataset.kind,caption:f.querySelector('figcaption')?.textContent??null,alt:f.querySelector('img')?.alt??null,src:f.querySelector('img')?.getAttribute('src')??null}));
   await ctx.close();
   const live=await browser.newPage();response=await live.goto(`${base}/films/the-truman-show/study/kitchen?spoilers=full`,{waitUntil:'networkidle'});assert.equal(response.status(),200);
   await live.getByRole('button',{name:/Инструменты к камере/}).click();await live.waitForFunction(()=>document.querySelector('.studyStage')?.getAttribute('data-kind')==='still');
   const still=await live.locator('figure.studyStage').evaluate(f=>({kind:f.dataset.kind,caption:f.querySelector('figcaption')?.textContent??null,alt:f.querySelector('img')?.alt??null,src:f.querySelector('img')?.getAttribute('src')??null}));
   await live.close(); result.entries[name]={article,bodyMarkers,illustration,still};
  }
  const a=result.entries.base,b=result.entries.patched;
  assert.equal(a.article.length,13);assert.equal(b.article.length,13);
  assert.deepEqual(a.article.map(({id,alt,src})=>({id,alt,src})),b.article.map(({id,alt,src})=>({id,alt,src})));
  assert.ok(a.article.every(x=>x.caption?.startsWith('Авторская иллюстрация')));
  assert.ok(b.article.every(x=>x.caption===null));
  assert.ok(b.article.every(x=>x.alt.includes('не кадр из фильма')));
  assert.ok(a.bodyMarkers.every(x=>x.present));assert.ok(b.bodyMarkers.every(x=>!x.present));
  assert.equal(a.illustration.kind,'illustration');assert.equal(b.illustration.kind,'illustration');
  assert.equal(a.illustration.alt,b.illustration.alt);assert.equal(a.illustration.src,b.illustration.src);
  assert.match(a.illustration.caption,/Авторская иллюстрация · не кадр фильма/);
  assert.doesNotMatch(b.illustration.caption,/Авторская иллюстрация|не кадр фильма/);
  assert.match(b.illustration.caption,/Рисунок сопровождает сцену/);
  assert.equal(a.still.kind,'still');assert.equal(b.still.kind,'still');
  assert.equal(a.still.alt,b.still.alt);assert.equal(a.still.src,b.still.src);
  assert.ok(a.still.caption.startsWith('Кадр фильма · '));
  assert.equal(a.still.caption.slice('Кадр фильма · '.length),b.still.caption);
  assert.match(b.still.caption,/Питер Уир/);assert.match(b.still.caption,/Отметка выборки приблизительна/);
  writeFileSync(OUTPUT_FILE,JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify({browser:result.browser,article:{count:a.article.length,baseCaptions:13,patchedCaptions:0,altAndSrcIdentical:true},illustration:{base:a.illustration.caption,patched:b.illustration.caption},still:{base:a.still.caption,patched:b.still.caption}},null,2));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
