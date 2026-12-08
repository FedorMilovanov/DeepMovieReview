// Synthetic PRISM lab route only, never production data. Node24, Chromium.
// BASE_URL, PLAYWRIGHT_MODULE, CHROME_BIN, OUTPUT_FILE required.
import assert from 'node:assert/strict';import {writeFileSync} from 'node:fs';import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE));
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox'],headless:true});const results=[];
const base=process.env.BASE_URL;
async function context(js=true){const c=await browser.newContext({viewport:{width:1280,height:800},javaScriptEnabled:js});const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));await p.goto(base+'/sextant-showcase-lab?case=cards-2',{waitUntil:'networkidle'});return {c,p,errors};}
async function snapshot(p){return p.locator('.editorialShowcase').evaluate(e=>({slug:e.getAttribute('data-active-slug'),title:e.querySelector('h2')?.textContent,review:e.querySelector('a.buttonPrimary')?.getAttribute('href'),pressed:[...e.querySelectorAll('.showcaseCard')].map(b=>b.getAttribute('aria-pressed'))}));}
try{
 for(let run=1;run<=3;run++){
  const {c,p,errors}=await context();const cards=p.locator('.showcaseCard');await cards.nth(1).hover();const hover=await snapshot(p);assert.equal(hover.slug,'synthetic-2');assert.equal(hover.review,'/films/synthetic-2');
  await p.locator('.editorialShowcase a.buttonPrimary').hover();const moved=await snapshot(p);assert.equal(moved.slug,'synthetic-1');assert.equal(moved.review,'/films/synthetic-1');
  await cards.nth(1).click();await p.locator('.editorialShowcase a.buttonPrimary').hover();const selected=await snapshot(p);assert.equal(selected.slug,'synthetic-2');assert.equal(selected.review,'/films/synthetic-2');assert.deepEqual(errors,[]);results.push({case:'mouse',run,hover,movedToCtaWithoutSelecting:moved,afterSelecting:selected,errors});await c.close();
 }
 for(let run=1;run<=3;run++){
  const {c,p,errors}=await context();await p.locator('.showcaseCard').nth(1).focus();const focus=await snapshot(p);assert.equal(focus.slug,'synthetic-2');await p.keyboard.press('Tab');const afterTab=await snapshot(p);const active=await p.evaluate(()=>({tag:document.activeElement?.tagName,href:document.activeElement?.getAttribute('href')}));assert.equal(afterTab.slug,'synthetic-1');assert.equal(active.tag,'BODY');await p.locator('.showcaseCard').nth(1).focus();await p.keyboard.press('Space');await p.keyboard.press('Tab');const afterSelectTab=await snapshot(p);const selectedActive=await p.evaluate(()=>({tag:document.activeElement?.tagName,href:document.activeElement?.getAttribute('href')}));assert.equal(afterSelectTab.slug,'synthetic-2');assert.equal(selectedActive.href,'/films/synthetic-2');assert.deepEqual(errors,[]);results.push({case:'keyboard-preview',run,focus,afterTab,active,afterSelectTab,selectedActive,errors});await c.close();
 }
 for(let run=1;run<=3;run++){
  const {c,p,errors}=await context(false);const before=await snapshot(p);await p.locator('.showcaseCard').nth(1).click();const after=await snapshot(p);assert.equal(before.slug,'synthetic-1');assert.equal(after.slug,'synthetic-1');const allLinks=await p.locator('.editorialShowcase a').evaluateAll(as=>as.map(a=>a.getAttribute('href')));assert.ok(!allLinks.includes('/films/synthetic-2'));assert.deepEqual(errors,[]);results.push({case:'no-js',run,before,afterClick:after,allLinks,errors});await c.close();
 }
 writeFileSync(process.env.OUTPUT_FILE,JSON.stringify({browser:browser.version(),node:process.version,syntheticLab:true,results},null,2));console.log(JSON.stringify(results,null,2));
}finally{await browser.close()}
