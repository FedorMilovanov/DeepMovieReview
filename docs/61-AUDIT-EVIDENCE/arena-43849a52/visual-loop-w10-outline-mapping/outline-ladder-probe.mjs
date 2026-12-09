// VISUAL LOOP W10 — outline projection per spoiler level (uncapped) + id<->href mapping audit on c54249a5.
// Closes W09's slice(0,30) gap and W03's open id<->href question. Observed facts only.
import { chromium } from "playwright-core";
import fs from "node:fs";

const BASE = process.argv[2] || "http://127.0.0.1:3221";
const OUT = process.argv[3] || "/tmp/w10-out";
const LEVELS = ["absent", "none", "minor", "major", "full"];

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const runs = [];

for (const level of LEVELS) {
  for (const w of [390, 1440]) {
    const q = level === "absent" ? "" : `?spoilers=${level}`;
    const ctx = await browser.newContext({ viewport: { width: w, height: w === 390 ? 844 : 900 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/films/the-truman-show${q}`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(2500);

    const pageAudit = await page.evaluate(() => {
      const anchors = Array.from(document.querySelectorAll('a[href^="#"]'));
      let inOutline = 0, mapsToH2 = 0, brokenHrefs = 0, notH2Target = 0;
      const broken = [], notH2 = [];
      for (const a of anchors) {
        const href = a.getAttribute("href") || "";
        if (a.closest('[class*="readingOutline"]') || (a.className || "").toString().includes("readingOutline")) inOutline++;
        const id = href.slice(1);
        if (!id) continue;
        const t = document.getElementById(id);
        if (!t) { brokenHrefs++; if (broken.length < 5) broken.push(href); }
        else if (t.tagName === "H2" || t.tagName === "H3") mapsToH2++;
        else { notH2Target++; if (notH2.length < 5) notH2.push(href + "->" + t.tagName); }
      }
      const current = document.querySelector('a[aria-current="location"]');
      const curHref = current ? (current.getAttribute("href") || "") : null;
      const curTarget = curHref ? document.getElementById(curHref.slice(1)) : null;
      return {
        totalAnchors: anchors.length, inOutline,
        mapsToH2, brokenHrefs, notH2Target,
        brokenSample: broken, notH2Sample: notH2,
        ariaCurrentHref: curHref,
        ariaCurrentTargetTag: curTarget ? curTarget.tagName : null,
        h2WithId: document.querySelectorAll("h2[id]").length,
      };
    });

    const trigger = await page.$('button:has-text("Разделы")');
    let panel = null, triggerFound = Boolean(trigger);
    if (trigger) {
      await trigger.click({ timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(500);
      panel = await page.evaluate(() => {
        const container = document.querySelector('[class*="readingOutlinePanel"], [class*="readingOutlineList"]') || document.querySelector('[class*="readingOutline"]');
        const all = container ? Array.from(container.querySelectorAll("a")).map((a, i) => ({
          i, text: (a.textContent || "").trim().slice(0, 28), cls: (a.className || "").toString().slice(0, 24),
          ariaCurrent: a.getAttribute("aria-current"), href: (a.getAttribute("href") || "").slice(0, 32),
        })) : [];
        return {
          containerAnchors: all.length,
          order: all,
          fullLink: !!document.querySelector(".readingOutlineFull"),
          fullLinkIsLast: all.length > 0 && (all[all.length - 1].cls.includes("readingOutlineFull") || all[all.length - 1].text.includes("Читать всё")),
        };
      });
      if (w === 390 || level === "full") await page.screenshot({ path: `${OUT}/panel-${level}-${w}.png` });
      await page.keyboard.press("Escape");
    }
    runs.push({ level, w, triggerFound, pageAudit, panel });
    await ctx.close();
  }
}
await browser.close();
fs.writeFileSync(`${OUT}/outline-ladder-report.json`, JSON.stringify(runs, null, 2));
for (const r of runs) {
  const p = r.panel;
  console.log("LADDER " + r.level + "@" + r.w + ": anchors=" + r.pageAudit.totalAnchors + " inOutline=" + r.pageAudit.inOutline + " mapsToH2=" + r.pageAudit.mapsToH2 + " broken=" + r.pageAudit.brokenHrefs + " notH2=" + r.pageAudit.notH2Target + " h2[id]=" + r.pageAudit.h2WithId + " | panelAnchors=" + (p ? p.containerAnchors : "-") + " fullLink=" + (p ? p.fullLink : "-") + " fullLinkIsLast=" + (p ? p.fullLinkIsLast : "-") + " cur=" + JSON.stringify(r.pageAudit.ariaCurrentHref) + "->" + r.pageAudit.ariaCurrentTargetTag);
}
