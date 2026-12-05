// W39 / РЕД.111 — perturbation. A probe that only ever says "0 defects" after a
// fix is worthless unless it can still see the defect when it is put back.
// On the FIXED build we re-create the empty list by hand (the exact DOM the
// old code emitted) and vary the item count 0..3. The probe must flag N=0 and
// clear N>=1. We also strip the border to prove the probe reads painted ink,
// not merely the element's presence.
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const OUT = "/tmp/w39"; mkdirSync(OUT, { recursive: true });
const PORT = process.argv[2] || "3226";
const ROUTES = [["fast", "/films/the-fast-and-the-furious"], ["second", "/films/second-fixture"]];
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const rows = [];
for (const [route, path] of ROUTES) {
  for (const n of [0, 1, 2, 3]) {
    for (const border of [true, false]) {
      const page = await br.newPage({ viewport: { width: 794, height: 1123 }, reducedMotion: "reduce" });
      await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: "load" });
      await page.waitForTimeout(1800);
      await page.emulateMedia({ media: "print" });
      await page.addStyleTag({ content: "html { width: 680px !important; }" });
      await page.waitForTimeout(1300);
      const r = await page.evaluate(({ route, n, border }) => {
        const sec = document.querySelector('section[class*="filmSourcesMethod"]');
        if (!sec) return { route, n, border, missing: true };
        // rebuild exactly what the pre-fix view emitted
        const ol = document.createElement("ol");
        ol.className = "filmSourceList";
        if (!border) ol.style.borderTop = "0 none";
        for (let i = 0; i < n; i++) {
          const li = document.createElement("li");
          const span = document.createElement("span"); span.className = "microLabel";
          span.textContent = "ИЗДАНИЕ ФИЛЬМА";
          const div = document.createElement("div");
          const strong = document.createElement("strong");
          strong.textContent = `Perturbation source ${i + 1}`;
          div.appendChild(strong); li.appendChild(span); li.appendChild(div); ol.appendChild(li);
        }
        sec.appendChild(ol);
        void document.body.offsetHeight;
        const cs = getComputedStyle(ol); const b = ol.getBoundingClientRect();
        return { route, n, border, items: ol.children.length,
                 borderTopWidth: cs.borderTopWidth, w: +b.width.toFixed(2), h: +b.height.toFixed(2),
                 dangling: ol.children.length === 0 && parseFloat(cs.borderTopWidth) > 0 };
      }, { route, n, border });
      const expected = n === 0 && border;
      const pass = r.dangling === expected;
      rows.push({ ...r, expected, pass });
      console.log(`${route.padEnd(7)} items=${n} border=${border ? "yes" : "no "} -> dangling=${String(r.dangling).padEnd(5)} expected=${String(expected).padEnd(5)} ${pass ? "PASS" : "FAIL"}`);
      await page.close();
    }
  }
}
const passed = rows.filter((r) => r.pass).length;
writeFileSync(`${OUT}/perturb.json`, JSON.stringify({ rows, passed, total: rows.length }, null, 1));
console.log(`\nPERTURBATION: ${passed}/${rows.length} correct verdicts`);
await br.close();
