import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, copyFileSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";

// Real processes and TCP sockets; fake Next/audit make the race deterministic.
test("contrast launcher uses its own ready process, not a pre-existing server", { timeout: 30000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "dmr-owned-server-"));
  let decoy;
  try {
    mkdirSync(join(dir, "scripts"), { recursive: true });
    mkdirSync(join(dir, "node_modules/next/dist/bin"), { recursive: true });
    mkdirSync(join(dir, ".next"));
    copyFileSync(new URL("../scripts/run-contrast-audit.mjs", import.meta.url), join(dir, "scripts/run-contrast-audit.mjs"));
    writeFileSync(join(dir, ".next/BUILD_ID"), "fixture-build");
    writeFileSync(join(dir, "node_modules/next/dist/bin/next"), `
const http = require('node:http');
const server = http.createServer((req,res)=>{ res.end(process.env.CASE === 'wrong-build' ? 'different-build' : 'fixture-build'); if (process.env.CASE === 'wrong-build') setTimeout(()=>process.exit(2),50); });
setTimeout(()=>server.listen(3214,'127.0.0.1',()=>{console.log('✓ Ready in 1ms'); if (process.env.CASE === 'dies') setTimeout(()=>process.exit(3),400);}), 150);
server.on('error',()=>process.exit(2));
`);
    writeFileSync(join(dir, "scripts/accessibility-audit.mjs"), `
import {writeFileSync} from 'node:fs';
const response=await fetch(process.env.BASE_URL); writeFileSync('audit-marker',await response.text());
if (process.env.CASE === 'dies') await new Promise(resolve=>setTimeout(resolve,3000));
`);
    const run = async mode => {
      const child = spawn(process.execPath, ["scripts/run-contrast-audit.mjs"], { cwd: dir, env: { ...process.env, CASE: mode }, stdio: "ignore" });
      const [code] = await once(child, "exit");
      return code;
    };
    decoy = createServer((_req, res) => res.end("WRONG SERVER"));
    await new Promise((resolve, reject) => { decoy.once("error", reject); decoy.listen(3214, "127.0.0.1", resolve); });
    assert.notEqual(await run("occupied"), 0);
    assert.equal(existsSync(join(dir, "audit-marker")), false, "audit must never run against decoy");
    await new Promise(resolve => decoy.close(resolve)); decoy = null;
    assert.equal(await run("valid"), 0);
    assert.equal(readFileSync(join(dir, "audit-marker"), "utf8"), "fixture-build");
    rmSync(join(dir, "audit-marker"));
    assert.notEqual(await run("wrong-build"), 0);
    assert.equal(existsSync(join(dir, "audit-marker")), false);
    assert.notEqual(await run("dies"), 0, "server death during audit must fail");
  } finally {
    if (decoy) await new Promise(resolve => decoy.close(resolve));
    rmSync(dir, { recursive: true, force: true });
  }
});
