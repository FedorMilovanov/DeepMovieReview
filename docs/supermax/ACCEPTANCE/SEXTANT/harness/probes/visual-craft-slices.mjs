// W13: bounded real-product view for independent, subjective visual review.
// Does not generate design verdicts: examine every original screenshot at native size.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const [base, out] = process.argv.slice(2);
const { PLAYWRIGHT_MODULE: mod, CHROME_BIN: bin, SOURCE_SHA: source, BUILD_ID: build } = process.env;
if (!base || !out || !mod || !bin || !/^[0-9a-f]{40}$/.test(source || '') || !build) throw Error('base out PLAYWRIGHT_MODULE CHROME_BIN SOURCE_SHA BUILD_ID required');
fs.mkdirSync(out, { recursive: true });
const routes = [
  ['home', '/'],
  ['catalog', '/films'],
  ['article', '/films/the-truman-show/article?spoilers=full'],
  ['dive', '/films/the-truman-show/dive?spoilers=full'],
  ['study', '/films/the-truman-show/study/kitchen?spoilers=full'],
  ['session', '/films/the-truman-show/session?spoilers=full'],
  ['making', '/films/the-truman-show/making'],
];
const { chromium } = await import(pathToFileURL(mod).href);
const browser = await chromium.launch({ executablePath: bin, args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] });
console.log(JSON.stringify({kind:'metadata', source, build, base, browser:browser.version(), note:'Caller supplies SHA and build, attest server separately. 100% page zoom and DPR1. Two samples per surface: initial and real wheel +0.8 viewport. No automated visual judgment; no after unless source/product changes.'}));
let failures = 0;
try {
  for (const [surface, route] of routes) for (const width of [390, 1440]) {
    const height = width === 390 ? 844 : 900;
    const context = await browser.newContext({ viewport:{ width, height }, deviceScaleFactor:1, reducedMotion:'no-preference' });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    try {
      const response = await page.goto(base + route, { waitUntil:'load', timeout:30000 });
      await page.mouse.move(width - 5, height - 5);
      await page.waitForTimeout(1500);
      const capture = async state => {
        const data = await page.evaluate(() => ({url:location.href, title:document.title, h1:document.querySelector('h1')?.innerText ?? null, scrollY, scrollHeight:document.documentElement.scrollHeight, viewportWidth:innerWidth, viewportHeight:innerHeight, pageWidth:document.documentElement.scrollWidth, active:document.activeElement?.tagName, bodyText:document.body.innerText.slice(0,300)}));
        const image = `${surface}-${width}-${state}.png`;
        await page.screenshot({ path:path.join(out,image), scale:'device' });
        console.log(JSON.stringify({surface,route,width,height,dpr:1,state,status:response.status(),image,data,errors}));
      };
      await capture('initial');
      await page.mouse.wheel(0, Math.round(height * 0.8));
      await page.waitForTimeout(1100);
      await capture('wheel');
    } catch (e) {
      failures++;
      console.log(JSON.stringify({surface,route,width,height,error:String(e),errors}));
    } finally { await context.close(); }
  }
} finally { await browser.close(); if (failures) process.exitCode = 1; }
