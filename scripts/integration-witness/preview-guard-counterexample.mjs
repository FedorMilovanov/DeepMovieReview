// Historical negative controls for AXIOM's proposed preview assertion.
// Run from a Git checkout with commit eb76b7f fetched; no network, no app edits.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const ref = 'eb76b7f73f157cb48c3f082929e28e45592187ab';
const guard = execFileSync('git', ['show', `${ref}:scripts/assert-static-preview-routes.mjs`], {encoding:'utf8'});
const root = mkdtempSync(join(tmpdir(), 'dmr-preview-guard-'));
function file(path, text) {
  const full = join(root, path); mkdirSync(dirname(full), {recursive:true}); writeFileSync(full, text); return full;
}
try {
  const guardPath = file('guard.mjs', guard);
  const { findStaticPreviewReads } = await import(pathToFileURL(guardPath));
  const direct = file('src/app/control/page.tsx', 'export default function P(){return process.env.DMR_PREVIEW_CONTENT_ENABLED;}');
  const safe = file('src/app/safe/page.tsx', 'export const dynamic = "force-dynamic"; export default function P(){return process.env.DMR_PREVIEW_CONTENT_ENABLED;}');
  const forced = file('src/app/forced/page.tsx', 'export const dynamic = "force-static"; export default function P(){return process.env.DMR_PREVIEW_CONTENT_ENABLED;}');
  const ssg = file('src/app/making/[slug]/page.tsx', 'export function generateStaticParams(){return [{slug:"one"}];} export default function P(){return process.env.DMR_PREVIEW_CONTENT_ENABLED;}');
  file('src/data/preview.ts', 'export const read = () => process.env.DMR_PREVIEW_CONTENT_ENABLED;');
  const singleQuote = file('src/app/single/page.tsx', "import {read} from '@/data/preview'; export default function P(){return read();}");
  const check = page => findStaticPreviewReads([page], root).length;
  assert.equal(check(direct), 1, 'positive control: static direct read must be flagged');
  assert.equal(check(safe), 0, 'control: force-dynamic direct read must not be flagged');
  for (const [name,page] of [['force-static',forced], ['generated [slug]',ssg], ['single-quoted import',singleQuote]]) {
    assert.equal(check(page), 0, `historical false-negative no longer reproduced: ${name}`);
    console.log(`FALSE PASS: ${name}`);
  }
  console.log('PASS controls: plain static direct read flagged; force-dynamic accepted.');
  console.log('Historical guard counterexample only; this is not a release gate.');
} finally { rmSync(root, {recursive:true, force:true}); }
