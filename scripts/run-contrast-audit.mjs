// Own the short-lived preview server for the dedicated rendered-contrast job.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { compareObservations, fingerprintBuildArtifact, readBuildId } from "./lib/build-identity.mjs";

const base = "http://127.0.0.1:3214";
// The ID comes from the actual Next build to be served, not from git HEAD.
const buildId = readBuildId(".next");
// Measure the artifact before serving it. This is a byte observation of the
// build output, not source attribution and not process attestation.
const artifactBefore = fingerprintBuildArtifact(".next");
const sha256 = value => createHash("sha256").update(value).digest("hex");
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
  let servedHtmlSha256;
  for (let attempt = 0; attempt < 80; attempt++) {
    if (serverError) throw serverError;
    if (serverExited || server.exitCode !== null) throw new Error("Owned Next server exited before readiness");
    // HTTP alone is not readiness: an unrelated process may already own 3214.
    // Next prints this only after successfully binding its listening socket.
    if (/\bReady in \d/.test(readyOutput)) {
      try {
        const response = await fetch(base, { redirect: "manual", signal: AbortSignal.timeout(2000) });
        if (response.status === 200) {
          const body = Buffer.from(await response.arrayBuffer());
          if (body.includes(Buffer.from(buildId)) && !serverExited && server.exitCode === null) {
            servedHtmlSha256 = sha256(body);
            // When Next prerendered this route, the served bytes must be that
            // file. A different body means this process is not serving this build.
            const prerendered = join(".next/server/app/index.html");
            if (existsSync(prerendered)) {
              assert.ok(body.equals(readFileSync(prerendered)), "Served root does not match the prerendered artifact on disk");
            }
            ready = true;
            break;
          }
        }
      } catch (error) {
        if (error?.code === "ERR_ASSERTION") throw error;
        /* bounded startup wait, not an audit result */
      }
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
  // The artifact must not change under the audit: that is what makes the
  // measured pages attributable to the bytes observed before the launch.
  const artifactAfter = fingerprintBuildArtifact(".next");
  const comparison = compareObservations(
    { buildId, artifactSha256: artifactAfter.sha256, servedHtmlSha256 },
    { buildId, artifactSha256: artifactBefore.sha256, servedHtmlSha256 },
  );
  assert.ok(comparison.consistent, `Build artifact changed during the audit: ${comparison.errors.join("; ")}`);
  process.exitCode = result.code === 0 ? 0 : 1;
} finally {
  audit?.kill();
  server.kill();
}
