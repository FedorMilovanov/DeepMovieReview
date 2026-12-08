import http from "node:http";
const upstream = "http://127.0.0.1:3361";
http.createServer(async (req, res) => {
  if (req.url.startsWith("/api/preview-cover-reel")) {
    res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
    return res.end(JSON.stringify({ entries: [] }));
  }
  const r = await fetch(upstream + req.url, { headers: { ...req.headers, host: "127.0.0.1:3361", "accept-encoding": "identity" }, redirect: "manual" });
  const h = Object.fromEntries(r.headers); delete h["content-encoding"]; delete h["transfer-encoding"]; delete h["content-length"];
  const body = Buffer.from(await r.arrayBuffer()); res.writeHead(r.status, { ...h, "content-length": body.length }); res.end(body);
}).listen(3362, "127.0.0.1", () => console.log("mutant proxy on 3362"));
