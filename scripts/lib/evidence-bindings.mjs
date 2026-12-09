// Experimental validation of independently collected witnesses. Embed these
// fields in the existing summary; this module does not create another manifest.
// Matching values are consistency checks, NOT cryptographic process attestation.
import { createHash } from 'node:crypto';
import { readFileSync, lstatSync, realpathSync } from 'node:fs';
import { isAbsolute, relative, resolve, sep } from 'node:path';

const sha = value => createHash('sha256').update(value).digest('hex');
const digest = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);

// The caller owns the input inventory. No claim is made that it covers external
// files, node_modules, environment or build-time network inputs.
export function fingerprintInventory(root, names) {
  const base = realpathSync(root);
  if (!Array.isArray(names) || !names.length || new Set(names).size !== names.length) throw new Error('An explicit nonempty unique inventory is required');
  const entries = names.map(name => {
    if (typeof name !== 'string' || !name || isAbsolute(name)) throw new Error('Invalid inventory path');
    const file = resolve(base, name), rel = relative(base, file);
    if (!rel || rel === '..' || rel.startsWith(`..${sep}`)) throw new Error('Inventory path escapes root');
    // Refuse symlink files AND symlink parent directories.
    let part = base;
    for (const segment of rel.split(sep)) {
      part = resolve(part, segment);
      if (lstatSync(part).isSymbolicLink()) throw new Error('Symlink in inventory');
    }
    if (!lstatSync(file).isFile()) throw new Error('Inventory entry is not a file');
    return { path: rel.split(sep).join('/'), sha256: sha(readFileSync(file)) };
  }).sort((a, b) => a.path.localeCompare(b.path, 'en'));
  if (new Set(entries.map(entry => entry.path)).size !== entries.length) throw new Error('Duplicate normalized path');
  return { sha256: sha(JSON.stringify(entries)), entries };
}

// This validates supplied observations only. In particular, the caller must
// obtain the owned process and network observations independently; a copied
// build ID or a self-reported URL cannot supply those witnesses.
export function validateEvidenceBindings(x) {
  const errors = [];
  const requireDigest = (field) => { if (!digest(x[field])) errors.push(`${field} missing or invalid`); };
  for (const field of ['inputBeforeBuild', 'inputAfterBuild', 'inputAfterAudit', 'artifactAtBuild', 'artifactAtLaunch', 'artifactAfterAudit', 'captureAtObservation', 'captureAtPublication']) requireDigest(field);
  if (digest(x.inputBeforeBuild) && digest(x.inputAfterBuild) && x.inputBeforeBuild !== x.inputAfterBuild) errors.push('inputs changed during build');
  if (digest(x.inputAfterBuild) && digest(x.inputAfterAudit) && x.inputAfterBuild !== x.inputAfterAudit) errors.push('source/build inputs changed after build');
  if (digest(x.artifactAtBuild) && digest(x.artifactAtLaunch) && x.artifactAtBuild !== x.artifactAtLaunch) errors.push('stale or substituted build artifact');
  if (digest(x.artifactAtLaunch) && digest(x.artifactAfterAudit) && x.artifactAtLaunch !== x.artifactAfterAudit) errors.push('artifact changed during audit');
  if (digest(x.captureAtObservation) && digest(x.captureAtPublication) && x.captureAtObservation !== x.captureAtPublication) errors.push('diagnostic changed after capture');
  try {
    const owned = new URL(x.ownedOrigin), observed = new URL(x.observedOrigin);
    if (owned.origin !== observed.origin || owned.origin === 'null') errors.push('browser origin differs from owned server');
  } catch { errors.push('server/browser origin missing or invalid'); }
  if (x.processWitness !== 'independently-observed') errors.push('owned server process not independently observed');
  if (x.mode === 'certification') {
    if (!/^[a-f0-9]{40}$/.test(x.expectedRevision ?? '') || x.sourceRevision !== x.expectedRevision || x.sourceClean !== true) errors.push('certification needs exact clean source revision');
  } else if (x.mode !== 'research') errors.push('unknown evidence mode');
  return { consistent: errors.length === 0, errors, note: 'Consistency only; inventory completeness and witness trust require independent review.' };
}
