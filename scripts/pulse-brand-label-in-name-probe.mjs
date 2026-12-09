import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
const axe = readFileSync("node_modules/axe-core/axe.min.js", "utf8");
const b = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); await p.goto("http://127.0.0.1:3411/");
await p.addScriptTag({ content: axe });
const run = async (label, mutate) => {
  await p.reload(); await p.addScriptTag({ content: axe });
  const r = await p.evaluate(async (m) => { if (m) new Function(m)(); const res = await axe.run("a.brand", { runOnly: ["label-content-name-mismatch"] }); return { v: res.violations.map(v => v.nodes.map(n => n.failureSummary)), pass: res.passes.length, inapplicable: res.inapplicable.length, incomplete: res.incomplete.length }; }, mutate);
  console.log(label, JSON.stringify(r));
};
await run("as-is", "");
await run("drop <title>", `document.querySelector("a.brand svg.movieWordmark title").remove()`);
await run("title→tagline order in label", `document.querySelector("a.brand").setAttribute("aria-label","MOVIE КИНО · ЧЕЛОВЕК · ИСТИНА")`);
await run("label = textContent exact", `const a=document.querySelector("a.brand"); a.setAttribute("aria-label", a.textContent + " — на главную")`);
await run("move subtitle out of svg into span", `const a=document.querySelector("a.brand"); const t=a.querySelector("text.movieTag"); t.remove(); const s=document.createElement("span"); s.textContent="КИНО · ЧЕЛОВЕК · ИСТИНА"; a.appendChild(s)`);
await b.close();
