/**
 * R81 / W54 — живой контроль: заявление о ревизии против наблюдения.
 *
 * Проверяются три случая на настоящих серверах, без подделок:
 *   1. СВОЯ сборка + заявление = HEAD дерева        => verified true
 *   2. СВОЯ сборка + заявление = другая ревизия     => verified FALSE (ловится)
 *   3. ЧУЖАЯ заглушка (200 на всё) + заявление      => UNVERIFIED, не подтверждение
 *
 * Случай 3 — тот самый сосед по порту, что обманул прежнюю готовность (R80).
 * Заглушка отвечает 200 и на манифест, поэтому проверка по коду сказала бы
 * «совпадает»; сравнение содержимого говорит «чужая сборка».
 *
 * Запуск: node docs/supermax/AUDITS/evidence/round81/revision-claim.mjs
 */
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { localBuildId, measureRevisionClaim, waitForVerifiedServer } from "../../../../../scripts/lib/build-identity.mjs";

const port = Number(process.env.R81_PORT ?? 3399);
const base = `http://127.0.0.1:${port}`;
const head = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
const expected = localBuildId();
const rows = [];

// --- Случаи 1 и 2: настоящий next start на свободном порту ---
const own = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "0.0.0.0", "-p", String(port)], { stdio: "pipe" });
let ownError;
own.on("error", error => { ownError = error; });
try {
  const identity = await waitForVerifiedServer(base, {
    server: { get error() { return ownError; }, get exitCode() { return own.exitCode; } },
    expected, attempts: 80, delayMs: 250,
  });
  rows.push({ case: "own build, claim equals HEAD", identityMatches: identity.matches,
    ...(await measureRevisionClaim({ base, claimed: head, expected, headRevision: head })) });
  rows.push({ case: "own build, claim is a different revision", identityMatches: identity.matches,
    ...(await measureRevisionClaim({ base, claimed: "0000000000000000000000000000000000000000", expected, headRevision: head })) });
  rows.push({ case: "own build, no claim at all", identityMatches: identity.matches,
    ...(await measureRevisionClaim({ base, claimed: null, expected, headRevision: head })) });
} finally { try { own.kill(); } catch { /* уже мёртв */ } }

// --- Случай 3: посторонний сервер, отвечающий 200 на любой адрес ---
const foreignPort = port + 1;
const foreign = createServer((_request, response) => {
  response.writeHead(200, { "content-type": "text/html" });
  response.end("<html><body>FOREIGN SERVER</body></html>");
});
await new Promise(resolve => foreign.listen(foreignPort, "127.0.0.1", resolve));
try {
  rows.push({ case: "foreign 200-to-everything server, claim present",
    ...(await measureRevisionClaim({ base: `http://127.0.0.1:${foreignPort}`, claimed: head, expected, headRevision: head })) });
} finally { foreign.close(); }

const verdicts = {
  ownClaimVerified: rows[0]?.verified === true,
  falseClaimCaught: rows[1]?.verified === false,
  noClaimIsUnverified: rows[2]?.verified === null && rows[2]?.claimed === null,
  foreignNeverConfirmed: rows[3]?.verified === null && rows[3]?.servedIdentity?.matches === false,
  everyDocumentHashed: rows.every(row => typeof row.document?.sha256 === "string" && row.document.sha256.length === 64),
  foreignDocumentDiffers: rows[3]?.document?.sha256 !== rows[0]?.document?.sha256,
};
// R81. В улику пишутся только СУЖДЕНИЯ, полученные сравнением, а не текст,
// пришедший из сети: CodeQL на хосте назвал запись сетевого тела в файл
// (js/http-to-file-access) и был прав. Сырые хеши и размеры печатаются в stdout
// для человека, а на диск ложатся булевы исходы и значения из постоянного набора.
const classify = row => row.verified === true ? "OWN_BUILD_CLAIM_MATCHES_HEAD"
  : row.verified === false ? "FALSE_CLAIM"
  : row.claimed === null ? "NO_CLAIM" : "FOREIGN_BUILD_UNVERIFIED";
const ownDocumentSha = rows[0]?.document?.sha256 ?? null;
const record = rows.map(row => ({
  case: row.case,
  verdict: classify(row),
  verified: row.verified,
  claimPresent: row.claimed !== null,
  servedMatches: row.servedIdentity.matches,
  documentRead: row.document.sha256 !== null,
  documentDiffersFromOwn: row.document.sha256 !== null && ownDocumentSha !== null && row.document.sha256 !== ownDocumentSha,
}));
const report = {
  measuredAt: new Date().toISOString(), head, expectedBuildId: expected,
  instrument: "scripts/lib/build-identity.mjs#measureRevisionClaim",
  persisted: "judgements only: network-derived text is printed, never written",
  rows: record, verdicts,
  verdict: Object.values(verdicts).every(Boolean) ? "CLAIM_SEPARATED_FROM_OBSERVATION" : "CONTROL_FAILED",
};
writeFileSync(new URL("./revision-claim.json", import.meta.url), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify({ verdict: report.verdict, verdicts,
  cases: rows.map(row => ({ case: row.case, verified: row.verified, matches: row.servedIdentity.matches,
    bytes: row.document.bytes, sha256: row.document.sha256 })) }, null, 2));
if (report.verdict !== "CLAIM_SEPARATED_FROM_OBSERVATION") process.exitCode = 1;
