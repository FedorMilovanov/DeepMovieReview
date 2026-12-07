// Run: node helper-screen.mjs /path/to/exact-157-archive /path/to/exact-160-archive
// No native commands execute: all process operations are injected mocks.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const roots = process.argv.slice(2);
assert.equal(roots.length, 2);
const results = [];
for (const [index, root] of roots.entries()) {
  const load = p => import(pathToFileURL(resolve(root, p)).href);
  const { rectangleContrast } = await load('scripts/lib/contrast-pixels.mjs');
  const { captureSimulatorScreenshot } = await load('scripts/lib/simulator-screenshot.mjs');
  const { withFreshGestureSimulator } = await load('scripts/lib/ios-fresh-simulator.mjs');
  const original = { udid: 'AAAAAAAA-BBBB-CCCC-DDDD-EEEEEEEEEEEE', physicalDevice: false,
    deviceTypeIdentifier: 'com.apple.CoreSimulator.SimDeviceType.iPhone-17-Pro', runtime: 'com.apple.CoreSimulator.SimRuntime.iOS-26-5' };
  const created = 'BBBBBBBB-CCCC-DDDD-EEEE-FFFFFFFFFFFF';
  const badPng = Buffer.from([137,80,78,71,13,10,26,10,0]);
  const image = alpha => ({ width: 1, height: 1, data: Buffer.from([255,255,255,alpha]) });
  const rect = { x: 0, y: 0, width: 1, height: 1 };
  assert.equal(rectangleContrast(image(255), rect, [0,0,0,1]).pixels, 1);
  let accepts254 = true;
  try { rectangleContrast(image(254), rect, [0,0,0,1]); } catch { accepts254 = false; }
  assert.equal(accepts254, index === 0, 'only source weakens exact candidate opacity contract');
  const captureCalls = [];
  const captured = captureSimulatorScreenshot({ udid: original.udid, file: '/mock/stale.png',
    run: (...args) => { captureCalls.push(args); throw Object.assign(new Error('timeout'), {code:'ETIMEDOUT'}); },
    read: () => badPng });
  assert.deepEqual(captured.bytes, badPng);
  assert.equal(captured.attempts, 1);
  assert.equal(captured.recoveredFromTimeout, true);
  // This explicitly proves *both* helpers accept stale invalid bytes; not a new source-only regression.
  const scenarios = [];
  for (const scenario of ['success', 'already-shutdown', 'unknown-shutdown', 'persistent-delete', 'warmup-failure']) {
    const calls = [], receipts = [];
    let callbacks = 0, failure = null;
    const config = { original, ci: true, simulatorApp: '/Applications/Xcode.app/Contents/Developer/Applications/Simulator.app',
      diagnostic: receipt => receipts.push(receipt) };
    const run = (command, args, options) => {
      calls.push({command,args,timeout:options?.timeout});
      if (args[1] === 'shutdown' && args[2] === original.udid && scenario.endsWith('shutdown'))
        throw new Error(scenario === 'already-shutdown' ? 'Unable to shutdown device in current state: Shutdown' : 'unexpected infrastructure failure');
      if (args[1] === 'delete' && scenario === 'persistent-delete') throw new Error('delete failed');
      if (args[1] === 'launch' && scenario === 'warmup-failure') throw new Error('launch failed');
      if (args[1] === 'list') return JSON.stringify({devices:{runtime:[{udid:created,state:'Shutdown'}]}});
      return args[1] === 'create' ? created : '';
    };
    try { await withFreshGestureSimulator(config, async () => { callbacks++; return 'mock callback'; }, {run}); }
    catch (error) { failure = error.message; }
    if (scenario === 'success') assert.equal(failure, null);
    if (scenario === 'already-shutdown') { assert.equal(callbacks, index === 0 ? 1 : 0); assert.equal(Boolean(failure), index !== 0); }
    if (scenario === 'unknown-shutdown') { assert.equal(callbacks, 0); assert.ok(failure); }
    if (scenario === 'persistent-delete') assert.ok(failure);
    if (scenario === 'warmup-failure') { assert.equal(callbacks, 0); assert.ok(failure); }
    const deletes = calls.filter(c => c.args[1] === 'delete');
    assert.ok(deletes.every(c => c.args[2] === created));
    if (scenario === 'persistent-delete') assert.equal(deletes.length, index === 0 ? 3 : 1);
    scenarios.push({scenario,callbacks,failure,deletionCommandBudgetMs:deletes.reduce((n,c)=>n+c.timeout,0),
      appWideCommands:calls.filter(c=>['killall','osascript'].includes(c.command)),receipts,calls});
  }
  results.push({revision:index === 0 ? '577108c2418ad8088df4cb356b8bd130f9d48e6c' : '34daf42a174e0e5bccaf9e90be41262a026207b6',
    acceptsAlpha254:accepts254, acceptsStaleNineBytePng:true, captureCalls, scenarios});
}
console.log(JSON.stringify({kind:'mocked-source-counterexamples-not-native-acceptance',results}, null, 2));
