import { auditPreviewGate, PUBLISHED_ANCHOR } from "../../scripts/preview-runtime-gate-audit.mjs";
import { createServer } from "node:http";
import { once } from "node:events";
const CLEAN = (extra = "") => `<html><body><p>${PUBLISHED_ANCHOR}</p>${extra}</body></html>`;
const pages = {
  off: { "/": CLEAN(), "/films": CLEAN(), "/api/preview-cover-reel": '{"entries":[]}' },
  on:  { "/": CLEAN(), "/films": CLEAN("<p>Форсаж</p>"), "/api/preview-cover-reel": '{"entries":[{"slug":"the-fast-and-the-furious","title":"Форсаж"}]}' },
};
async function run(mode, inventory) {
  const s = createServer((req, res) => {
    const p = pages[mode][req.url];
    if (!p) { res.writeHead(404, {"content-type":"text/html"}); return res.end('<div>404 / Не найдено</div>'); }
    res.writeHead(200, { "content-type": req.url.startsWith("/api") ? "application/json" : "text/html" });
    res.end(p);
  });
  s.listen(0,"127.0.0.1"); await once(s,"listening");
  const base = `http://127.0.0.1:${s.address().port}`;
  try { return await auditPreviewGate(base, mode, inventory); } finally { s.close(); await once(s,"close"); }
}
const base = [
  { route: "/", kind: { off: "content", on: "content" } },
  { route: "/films", kind: { off: "content", on: "visible:Форсаж" } },
];
const variants = {
  "absent/absent":        { off: "absent", on: "absent" },
  "content/content":      { off: "content", on: "content" },
  "visible:/visible:":    { off: "visible:entries", on: "visible:entries" },
  "visible:Форсаж both":  { off: "visible:Форсаж", on: "visible:Форсаж" },
  "json-empty:entries":   { off: "json-empty:entries", on: "json-empty:entries" },
};
for (const [name, kind] of Object.entries(variants)) {
  const inv = [...base, { route: "/api/preview-cover-reel", kind }];
  const off = await run("off", inv), on = await run("on", inv);
  console.log(`\n${name}`);
  console.log(`  off: ${off.ok ? "PASS" : "FAIL"} ${off.findings.map(f=>f.slice(0,110)).join(" | ")}`);
  console.log(`  on : ${on.ok ? "PASS" : "FAIL"} ${on.findings.map(f=>f.slice(0,110)).join(" | ")}`);
}
