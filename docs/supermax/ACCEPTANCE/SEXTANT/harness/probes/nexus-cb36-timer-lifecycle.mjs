// Separate-process lifecycle controls; requires only the archived helper and Node.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
const root = resolve(process.env.REPO_ROOT), out = resolve(process.env.OUTPUT_FILE);
const ref = process.env.EXPECT_REF === 'yes', clear = process.env.EXPECT_CLEAR === 'yes';
const url = pathToFileURL(join(root, 'scripts/lib/native-safari.mjs')).href;
const prefix = `import { waitForStableNativeTarget as wait } from ${JSON.stringify(url)};`;
const scripts = {
  stalled: `${prefix}\ntry { await wait(() => new Promise(() => {}), { timeout: 100 }); console.log('unexpected'); } catch(e) { console.log('caught:'+e.message); }`,
  success: `${prefix}\nawait wait(() => Promise.resolve({ready:true}), { timeout: 5000, pause: async () => {} }); console.log('settled');`,
  reject: `${prefix}\ntry { await wait(() => Promise.reject(new Error('read-failure')), { timeout: 5000 }); } catch(e) { console.log('caught:'+e.message); }`,
};
const result = {};
for (const [name, code] of Object.entries(scripts)) {
  const t = Date.now(), child = spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8', timeout: 1500 });
  result[name] = { status: child.status, error: child.error?.code ?? null, signal: child.signal, elapsedMs: Date.now()-t, stdout: child.stdout, stderr: child.stderr };
}
if (ref) { assert.equal(result.stalled.status, 0); assert.match(result.stalled.stdout, /caught:Native target did not settle/); }
else { assert.equal(result.stalled.status, 13); assert.doesNotMatch(result.stalled.stdout, /caught:/); }
for (const name of ['success', 'reject']) {
  if (clear) assert.equal(result[name].status, 0, `${name} should exit after work`);
  else assert.equal(result[name].error, 'ETIMEDOUT', `${name} leaked its referenced budget timer`);
}
writeFileSync(out, JSON.stringify({ root, node: process.version, result }, null, 2)); console.log(JSON.stringify(result, null, 2));
