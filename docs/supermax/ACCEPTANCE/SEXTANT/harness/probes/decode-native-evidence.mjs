// Reconstruct exact-head Checks API receipts using that revision's own decoder.
// Transport validation is not a native-test pass.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
const dir = resolve(process.env.EVIDENCE_DIR);
const revision = process.env.EVIDENCE_REVISION;
assert.match(revision ?? '', /^[a-f0-9]{40}$/);
const { decodeEvidence } = await import(pathToFileURL(resolve(process.env.EVIDENCE_MODULE)));
const out = {};
for (const kind of ['gesture', 'safari']) {
  const check = JSON.parse(readFileSync(join(dir, `${kind}-check.json`), 'utf8'));
  const rows = JSON.parse(readFileSync(join(dir, `${kind}-chunks.json`), 'utf8'));
  const { bytes, payload, manifest } = decodeEvidence(check, rows, revision);
  out[kind] = { checkId: check.id, checkName: check.name, manifest, uncompressedBytes: bytes.length, scans: payload.scans.length, failures: payload.summary.failures.length };
  if (kind === 'gesture') {
    writeFileSync(join(dir, 'gesture-decoded.json'), JSON.stringify(payload, null, 2));
    const evidence = payload.scans[0]?.assistiveEvidence;
    out.gesture.observed = { initialNavigation: payload.summary.initialNavigation, phase: payload.summary.phase, xcodebuild: payload.summary.xcodebuild, eventKinds: payload.summary.events?.map(x => x.kind), actions: evidence?.actions?.length, screenshots: evidence?.screenshots?.length, menuNavigations: payload.summary.menuNavigations?.length, baselinePresent: !!payload.summary.spoilerBaseline, routeMarkerBaselines: payload.summary.routeMarkerBaselines };
  } else {
    const evidence = payload.scans[0]?.assistiveEvidence;
    out.safari.observed = { failedPageState: payload.summary.failedPageState, nativeScreenshotTransport: payload.summary.nativeScreenshotTransport, independentGestureAfterDriverFailure: payload.summary.independentGestureAfterDriverFailure, lifecycle: payload.summary.nativeGestureIsolation?.lifecycle?.map(({ phase, elapsedMs }) => ({ phase, elapsedMs })), actions: evidence?.actions?.length, screenshots: evidence?.screenshots?.length };
    for (const [i, item] of (evidence?.screenshots ?? []).entries()) {
      assert.equal(typeof item.data, 'string');
      const b = Buffer.from(item.data, 'base64');
      assert.equal(b.toString('base64'), item.data, 'screenshot base64 must be canonical');
      assert.ok(b.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')));
      writeFileSync(join(dir, `safari-screenshot-${i}.png`), b);
      out.safari.observed[`screenshot${i}`] = { label: item.route, bytes: b.length, sha256: createHash('sha256').update(b).digest('hex') };
    }
  }
}
writeFileSync(join(dir, 'receipt-summary.json'), JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
