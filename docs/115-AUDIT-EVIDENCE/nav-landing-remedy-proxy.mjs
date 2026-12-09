// Test harness only: serves the preview on another port with
// data-scroll-behavior="smooth" added to the <html> tag of HTML responses.
// The product is not modified. HTML is buffered and rewritten; cache/encoding
// headers are adjusted. This is not a production proxy or a timing-equivalent build.
// usage: node nav-landing-remedy-proxy.mjs [port=3216] [upstreamPort=3215]
import http from "node:http";

const port = Number(process.argv[2] ?? 3216);
const upstreamPort = Number(process.argv[3] ?? 3215);
const upstreamHost = "127.0.0.1";
const needle = '<html lang="ru">';
const replacement = '<html lang="ru" data-scroll-behavior="smooth">';
const stats = { requests: 0, html: 0, rewritten: 0, missed: 0, errors: 0 };

const server = http.createServer((request, response) => {
  stats.requests += 1;
  const headers = { ...request.headers, host: `${upstreamHost}:${upstreamPort}`, "accept-encoding": "identity" };
  delete headers["if-none-match"];
  delete headers["if-modified-since"];
  const upstream = http.request({ host: upstreamHost, port: upstreamPort, method: request.method, path: request.url, headers }, upstream => {
    const type = String(upstream.headers["content-type"] ?? "");
    if (!type.includes("text/html")) {
      response.writeHead(upstream.statusCode ?? 502, upstream.headers);
      upstream.pipe(response);
      return;
    }
    stats.html += 1;
    const chunks = [];
    upstream.on("data", chunk => chunks.push(chunk));
    upstream.on("end", () => {
      const before = Buffer.concat(chunks).toString("utf8");
      const after = before.replace(needle, replacement);
      if (after === before) {
        stats.missed += 1;
        if (process.env.PROXY_LOG_MISSES) console.log(`miss ${request.method} ${request.url} status=${upstream.statusCode} type=${type} head=${JSON.stringify(before.slice(0, 90))}`);
      } else stats.rewritten += 1;
      const body = Buffer.from(after, "utf8");
      const outHeaders = { ...upstream.headers };
      delete outHeaders["content-length"];
      delete outHeaders["content-encoding"];
      delete outHeaders["transfer-encoding"];
      delete outHeaders.etag;
      delete outHeaders["last-modified"];
      outHeaders["content-length"] = String(body.length);
      response.writeHead(upstream.statusCode ?? 502, outHeaders);
      response.end(body);
    });
  });
  upstream.on("error", error => {
    stats.errors += 1;
    response.writeHead(502, { "content-type": "text/plain; charset=utf-8" });
    response.end(String(error));
  });
  request.pipe(upstream);
});

server.listen(port, "0.0.0.0", () => {
  console.log(`remedy proxy on ${port} -> ${upstreamHost}:${upstreamPort}`);
});
const report = () => console.log(`proxy stats ${JSON.stringify(stats)}`);
process.on("SIGTERM", () => { report(); process.exit(0); });
process.on("SIGINT", () => { report(); process.exit(0); });
