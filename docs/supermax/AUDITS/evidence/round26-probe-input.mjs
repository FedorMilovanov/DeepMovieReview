import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtempSync } from "node:fs";
import chromium from '@sparticuz/chromium';
import { chromium as pw } from 'playwright';
import { writeFileSync } from 'node:fs';
const outDir = mkdtempSync(join(tmpdir(), "dmr-probe-"));

const browser = await pw.launch({ executablePath: await chromium.executablePath(), headless: true, args: ['--no-sandbox','--disable-dev-shm-usage'] });
const rows=[];
for (const [label, waitMs, kind] of [['wheel-after-land',800,'wheel'],['key-after-land',800,'key'],['wheel-during-wait',300,'wheel']]) {
  const ctx = await browser.newContext({ viewport:{width:390,height:900} });
  const p = await ctx.newPage();
  await p.goto('http://127.0.0.1:3717/films/the-truman-show/article?spoilers=major#truman-article-bonds',{waitUntil:'load'});
  await p.waitForTimeout(waitMs);
  const before = await p.evaluate(()=>Math.round(window.scrollY));
  if (kind==='wheel') await p.mouse.wheel(0,-3000); else await p.keyboard.press('PageUp');
  await p.waitForTimeout(200);
  const justAfter = await p.evaluate(()=>Math.round(window.scrollY));
  await p.waitForTimeout(2600);
  const r = await p.evaluate(()=>({y:Math.round(window.scrollY),behavior:getComputedStyle(document.documentElement).scrollBehavior,inline:document.documentElement.style.scrollBehavior}));
  rows.push({label,before,justAfter,...r});
  console.log(`${label}: before=${before} justAfter=${justAfter} final=${r.y} behavior=${r.behavior} inline="${r.inline}"`);
  await ctx.close();
}
writeFileSync(join(outDir, "r26-input.json"),JSON.stringify(rows,null,2));
await browser.close();
