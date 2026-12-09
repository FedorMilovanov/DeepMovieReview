const base = process.env.BASE_URL;
const routes = (process.env.ROUTES||"").split(",").filter(Boolean).length ? process.env.ROUTES.split(",") : ["/films/the-truman-show", "/films/the-truman-show?spoilers=none", "/films/the-truman-show?spoilers=minor", "/films/the-truman-show?spoilers=major", "/films/the-truman-show?spoilers=full", "/films/the-truman-show/article?spoilers=full", "/films/the-truman-show/session?spoilers=minor", "/study/kitchen?spoilers=major", "/films"];
const t = async (u) => { const s = performance.now(); const r = await fetch(base + u); const b = await r.arrayBuffer(); return { status: r.status, ttfb: performance.now() - s, bytes: b.byteLength, cache: r.headers.get("x-nextjs-cache"), cc: r.headers.get("cache-control"), vary: r.headers.get("vary") }; };
const med = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
for (const u of routes) {
  const cold = await t(u); const warm = []; for (let i = 0; i < 15; i++) warm.push((await t(u)).ttfb);
  const conc = 20, dur = 4000; let n = 0, errs = 0; const lat = []; const end = Date.now() + dur;
  await Promise.all(Array.from({ length: conc }, async () => { while (Date.now() < end) { try { const r = await t(u); if (r.status !== 200) errs++; lat.push(r.ttfb); n++; } catch { errs++; } } }));
  console.log(JSON.stringify({ route: u, status: cold.status, kb: Math.round(cold.bytes / 1024), cache: cold.cache, cc: cold.cc, warm_med_ms: +med(warm).toFixed(1), rps: +(n / (dur / 1000)).toFixed(0), p50_ms: +med(lat).toFixed(1), p95_ms: +lat.sort((a, b) => a - b)[Math.floor(lat.length * .95)].toFixed(1), errs }));
}
