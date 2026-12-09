import { auditPreviewGate, PUBLISHED_ANCHOR, TITLE_MARKERS } from "../../scripts/preview-runtime-gate-audit.mjs";
import { createServer } from "node:http";
import { once } from "node:events";
import { readFileSync } from "node:fs";

const CLEAN = (x="") => `<html><body><p>${PUBLISHED_ANCHOR}</p>${x}</body></html>`;
// A realistic API body for the ONE draft on main, built from what the route returns:
// {slug, title, year, statusLabel, poster, video, width, height}
const DRAFT = { slug: "the-fast-and-the-furious", title: "Форсаж", year: 2001,
  statusLabel: "В разработке", poster: "/covers/cinematic-nocturnal-poster.webp",
  video: "/covers/cinematic-nocturnal-light.mp4", width: 1470, height: 630 };
const pages = {
  off: { "/": CLEAN(), "/films": CLEAN(), "/api/preview-cover-reel": '{"entries":[]}' },
  on:  { "/": CLEAN(), "/films": CLEAN("<p>Форсаж</p>"), "/api/preview-cover-reel": JSON.stringify({entries:[DRAFT]}) },
};
async function run(mode, inv) {
  const s = createServer((q,r)=>{ const p=pages[mode][q.url];
    if(!p){r.writeHead(404,{"content-type":"text/html"});return r.end("<div>404 / Не найдено</div>");}
    r.writeHead(200,{"content-type":q.url.startsWith("/api")?"application/json":"text/html"}); r.end(p); });
  s.listen(0,"127.0.0.1"); await once(s,"listening");
  const b=`http://127.0.0.1:${s.address().port}`;
  try { return await auditPreviewGate(b, mode, inv); } finally { s.close(); await once(s,"close"); }
}
const base=[{route:"/",kind:{off:"content",on:"content"}},{route:"/films",kind:{off:"content",on:"visible:Форсаж"}}];
const rows = {
  "no API row at all":            base,
  "API row visible: (empty)":     [...base,{route:"/api/preview-cover-reel",kind:{off:"visible:",on:"visible:"}}],
  "API row absent (structured)":  [...base,{route:"/api/preview-cover-reel",kind:{off:"absent",on:"absent"}}],
};
for (const [name, inv] of Object.entries(rows)) {
  const off = await run("off", inv);
  const marker = "Форсаж";
  // simulate a LEAKY off-side: the API returns the draft while the flag is off
  const leakyOff = await (async () => {
    const saved = pages.off["/api/preview-cover-reel"];
    pages.off["/api/preview-cover-reel"] = JSON.stringify({entries:[DRAFT]});
    const r = await run("off", inv);
    pages.off["/api/preview-cover-reel"] = saved;
    return r;
  })();
  console.log(`\n${name}`);
  console.log(`  clean off-side : ${off.ok ? "PASS" : "FAIL"}`);
  console.log(`  LEAKY off-side : ${leakyOff.ok ? "PASS  ← leak invisible" : "FAIL  ← leak caught"} ${leakyOff.findings.filter(f=>f.includes("/api")).join(" | ")}`);
}
