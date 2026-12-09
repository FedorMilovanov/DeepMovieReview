import http from "node:http";
const upstream = "http://127.0.0.1:3381";
http.createServer(async (req, res) => {
  const r = await fetch(upstream + req.url, { headers: { ...req.headers, host: "127.0.0.1:3381", "accept-encoding": "identity" }, redirect: "manual" });
  const h = Object.fromEntries(r.headers); delete h["content-encoding"]; delete h["transfer-encoding"]; delete h["content-length"];
  let body = Buffer.from(await r.arrayBuffer());
  if (req.url.startsWith("/api/preview-cover-reel")) {
    const j = JSON.parse(body.toString()); j.entries = j.entries.map(e => ({ ...e, slug: "synthetic-other-film", title: "SYNTHETIC WRONG DRAFT" }));
    body = Buffer.from(JSON.stringify(j));
  }
  res.writeHead(r.status, { ...h, "content-length": body.length }); res.end(body);
}).listen(3382, "127.0.0.1", () => console.log("wrong-draft proxy on 3382"));
