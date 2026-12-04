// РЕД.107 — the one A/B difference, isolated and repeated A/A.
// usage: node w35-noise.mjs PORT_A PORT_B
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
const OUT = "/tmp/w35/noise"; mkdirSync(OUT, { recursive: true });
const [A, B] = process.argv.slice(2);
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const shot = async (port, name) => {
  const ctx = await br.newContext({ viewport: { width: 768, height: 900 }, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${port}/films/the-truman-show`, { waitUntil: "load" });
  await page.waitForTimeout(1800);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  await ctx.close();
};
for (let i = 1; i <= 3; i++) {
  await shot(A, `ab-${i}-a`);
  await shot(B, `ab-${i}-b`);
  await shot(B, `aa-${i}-a`);
  await shot(B, `aa-${i}-b`);
  console.log(`repeat ${i} captured`);
}
await br.close();
