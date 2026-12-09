// PULSE: measures the window between `next start` and the first 200 on a route,
// and what a client sees inside it (ECONNREFUSED / 404 / 500). Usage:
//   node scripts/pulse-start-readiness.mjs [route] [cwd]
import { spawn } from "node:child_process";
const route = process.argv[2] || "/films"; const cwd = process.argv[3] || process.cwd();
const port = 3420 + Math.floor(Math.random() * 50);
const t0 = performance.now();
const srv = spawn("npx", ["next", "start", "-H", "127.0.0.1", "-p", String(port)], { cwd, env: { ...process.env, DMR_SITE_INDEXING_ENABLED: "true", DMR_PREVIEW_CONTENT_ENABLED: "true", DMR_SITE_URL: "https://deepwaters.example.test" }, stdio: ["ignore", "pipe", "pipe"], detached: true });
let readyAt = null; srv.stdout.on("data", d => { if (!readyAt && /Ready in/.test(String(d))) readyAt = Math.round(performance.now() - t0); });
const log = [];
for (;;) {
  const t = Math.round(performance.now() - t0); let r;
  try { const res = await fetch(`http://127.0.0.1:${port}${route}`, { signal: AbortSignal.timeout(5000) }); const txt = await res.text(); r = `${res.status} len=${txt.length} h1=${/<h1/.test(txt)}`; } catch (e) { r = "ERR " + (e.cause?.code || e.name); }
  log.push([t, r]); if (/^200/.test(r) || t > 30000) break;
  await new Promise(res => setTimeout(res, 25));
}
try { process.kill(-srv.pid, "SIGTERM"); } catch { srv.kill("SIGTERM"); }
const transitions = log.filter((x, i) => i === 0 || x[1] !== log[i - 1][1]);
console.log(JSON.stringify({ route, readyLogAt_ms: readyAt, first200_ms: log.at(-1)[0], probes: log.length, transitions }));
setTimeout(() => process.exit(0), 300);
