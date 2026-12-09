// Own the short-lived preview server for the dedicated rendered-contrast job.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";

const base = "http://127.0.0.1:3214";
// The ID comes from the actual Next build to be served, not from git HEAD.
const buildId = readFileSync(".next/BUILD_ID", "utf8").trim();
assert.ok(/^[A-Za-z0-9_-]{1,128}$/.test(buildId), "Invalid or missing Next build ID");
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "0.0.0.0", "-p", "3214"], { stdio: ["ignore", "pipe", "inherit"] });
let serverError;
let readyOutput = "";
let serverExited = false;
let onServerExit;
const serverExit = new Promise(resolve => { onServerExit = resolve; });
server.on("error", error => { serverError = error; onServerExit(); });
server.on("exit", () => { serverExited = true; onServerExit(); });
server.stdout.on("data", chunk => {
  process.stdout.write(chunk);
  readyOutput = (readyOutput + chunk.toString()).slice(-8192);
});
let audit;
try {
  let ready = false;
  for (let attempt = 0; attempt < 80; attempt++) {
    if (serverError) throw serverError;
    if (serverExited || server.exitCode !== null) throw new Error("Owned Next server exited before readiness");
    // HTTP alone is not readiness: an unrelated process may already own 3214.
    // Next prints this only after successfully binding its listening socket.
    if (/\bReady in \d/.test(readyOutput)) {
      try {
        const response = await fetch(base, { redirect: "manual", signal: AbortSignal.timeout(2000) });
        if (response.status === 200 && (await response.text()).includes(buildId) && !serverExited && server.exitCode === null) { ready = true; break; }
      } catch { /* bounded startup wait, not an audit result */ }
    }
    await delay(250);
  }
  assert.ok(ready, "Owned Next server did not become ready with the expected build ID");
  audit = spawn(process.execPath, ["scripts/accessibility-audit.mjs"], {
    stdio: "inherit", env: { ...process.env, BASE_URL: base, A11Y_RENDERED_CONTRAST: "true" },
  });
  const auditExit = new Promise((resolve, reject) => {
    audit.once("error", reject);
    audit.once("exit", code => resolve({ code }));
  });
  const result = await Promise.race([auditExit, serverExit.then(() => ({ serverExited: true }))]);
  if (result.serverExited || serverExited || server.exitCode !== null) throw new Error("Owned Next server exited during the audit");
  process.exitCode = result.code === 0 ? 0 : 1;
} finally {
  audit?.kill();
  server.kill();
}
