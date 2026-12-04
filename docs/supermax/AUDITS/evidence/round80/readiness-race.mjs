/**
 * R80 / W53. Гипотеза: проверка готовности «любой 200 на порту» принимает
 * чужой сервер, пока наш next start ещё не успел упасть на занятом порту.
 *
 * Порт-ретрай в Next включается только в dev (start-server.js: isDev), поэтому
 * версия «next уйдёт на другой порт» опровергнута чтением кода. Остаётся гонка:
 * первый опрос уходит раньше, чем наш процесс узнает про EADDRINUSE.
 *
 * Контроль занимает свободный порт посторонним сервером и повторяет ТОЧНО тот
 * цикл готовности, что стоит в run-contrast-audit.mjs.
 */
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { writeFileSync } from "node:fs";
import { localBuildId, verifyServedBuild, waitForVerifiedServer } from "../../../../../scripts/lib/build-identity.mjs";

const port = Number(process.env.R80_PORT ?? 3299);
const base = `http://127.0.0.1:${port}`;
const foreign = createServer((_req, res) => { res.writeHead(200, { "content-type": "text/plain" }); res.end("FOREIGN SERVER"); });
await new Promise(resolve => foreign.listen(port, "127.0.0.1", resolve));

const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "0.0.0.0", "-p", String(port)], { stdio: "pipe" });
let serverError;
server.on("error", error => { serverError = error; });
let stderr = "";
server.stderr.on("data", chunk => { stderr += String(chunk); });

// ТОЧНАЯ копия существующего цикла готовности.
let ready = false, attempts = 0, answeredBy = null;
const started = Date.now();
for (let attempt = 0; attempt < 80; attempt++) {
  attempts = attempt + 1;
  if (serverError) break;
  if (server.exitCode !== null) break;
  try {
    const response = await fetch(base, { signal: AbortSignal.timeout(2000) });
    // R81. Тело ответа — недоверенные данные; раньше оно писалось в улику
    // (CodeQL: js/http-to-file-access). Наблюдение сохраняется как ФАКТ
    // сравнения с известной константой, а не как полученный текст.
    if (response.ok) { ready = true; answeredBy = (await response.text()) === "FOREIGN SERVER" ? "FOREIGN SERVER" : "OTHER"; break; }
  } catch { /* bounded startup wait */ }
  await delay(250);
}
const elapsed = Date.now() - started;
const identity = await verifyServedBuild(base, localBuildId());
const exitCode = server.exitCode;
// Тот же порт, тот же посторонний сервер — но новая проверка готовности.
let newReadiness = null;
try {
  const accepted = await waitForVerifiedServer(base, {
    server: { exitCode: server.exitCode }, expected: localBuildId(), attempts: 4, delayMs: 50,
  });
  newReadiness = { accepted: true, matches: accepted.matches };
} catch (error) {
  newReadiness = { accepted: false, error: String(error.message).slice(0, 160) };
}
try { server.kill(); } catch { /* уже мёртв */ }
foreign.close();

// Отрицательный контроль: на СВОБОДНОМ порту своя сборка обязана приниматься.
// Гейт, который только отвергает, бесполезен.
const freePort = port + 1;
const freeBase = `http://127.0.0.1:${freePort}`;
const own = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "0.0.0.0", "-p", String(freePort)], { stdio: "pipe" });
let ownReadiness = null;
try {
  const accepted = await waitForVerifiedServer(freeBase, {
    server: { get exitCode() { return own.exitCode; } }, expected: localBuildId(), attempts: 60, delayMs: 250,
  });
  ownReadiness = { accepted: true, matches: accepted.matches, reason: accepted.reason };
} catch (error) {
  ownReadiness = { accepted: false, error: String(error.message).slice(0, 160) };
}
try { own.kill(); } catch { /* уже мёртв */ }

const report = {
  port, elapsedMs: elapsed, attempts,
  oldPredicateReady: ready,
  answeredBy,
  servedBuildIdentity: identity,
  ourServerExitCodeAtDecision: exitCode,
  ourServerStderrHead: stderr.slice(0, 300),
  newReadiness, ownReadiness,
  ownBuildAccepted: ownReadiness.accepted === true && ownReadiness.matches === true,
  verdict: ready && identity.matches === false
    ? "FOREIGN_SERVER_ACCEPTED_AS_READY"
    : ready && identity.matches === true ? "OWN_SERVER_READY" : "NOT_REPRODUCED",
};
writeFileSync(new URL("./readiness-race.json", import.meta.url), JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify({ oldPredicateReady: ready, answeredBy, identity: identity.matches, reason: identity.reason, attempts, elapsed, newReadiness, ownReadiness, ownBuildAccepted: report.ownBuildAccepted, verdict: report.verdict }, null, 2));
