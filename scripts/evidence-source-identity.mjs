// Fail closed when an audit claims a Git revision for an archive, dirty tree,
// or unexpected checkout. This identifies source, NOT the running build/server.
import { execFileSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export function checkEvidenceSource(directory, expectedRevision) {
  const root = realpathSync(resolve(directory));
  if (!/^[a-f0-9]{40}$/i.test(expectedRevision ?? '')) throw new Error('Expected a full 40-character commit SHA');
  const git = (...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  let top, actual, status;
  try {
    top = realpathSync(git('rev-parse', '--show-toplevel'));
    actual = git('rev-parse', 'HEAD');
    status = git('status', '--porcelain=v1', '--untracked-files=normal');
  } catch { throw new Error('Source is not an accessible Git working tree'); }
  if (top !== root) throw new Error(`Source is not the checkout root: ${root}; Git resolved ${top}`);
  if (actual.toLowerCase() !== expectedRevision.toLowerCase()) throw new Error(`Source HEAD mismatch: ${actual}`);
  if (status) throw new Error('Source working tree is dirty or has untracked files');
  return { sourceRevision: actual, sourceRoot: root, sourceClean: true };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try { console.log(JSON.stringify(checkEvidenceSource(process.argv[2] ?? '.', process.argv[3]), null, 2)); }
  catch (error) { console.error(`Evidence source identity: ${error.message}`); process.exitCode = 1; }
}
