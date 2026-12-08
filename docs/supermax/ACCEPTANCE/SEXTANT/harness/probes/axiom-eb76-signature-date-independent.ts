// Copy to donor checkout root, bundle with its esbuild --platform=node --format=cjs,
// execute there. Synthetic typed strings only, no claim about a real ledger.
import assert from 'node:assert/strict';
import { reviewBasis } from './src/lib/evidence-review';
import { auditEvidenceBasis } from './src/lib/evidence-audit';
import { deriveConfidence } from './src/lib/evidence-reliability';
const cases = [
  {name:'valid-same',reviewedAt:'2026-03-01',observedAt:'2026-03-01',expectedFindings:0},
  {name:'valid-after',reviewedAt:'2026-03-02',observedAt:'2026-03-01',expectedFindings:0},
  {name:'review-before',reviewedAt:'2026-03-01',observedAt:'2026-03-02',expectedFindings:1},
  {name:'invalid-observation-date',reviewedAt:'2026-03-01',observedAt:'2026-02-30',expectedFindings:0},
  {name:'invalid-observation-day-zero',reviewedAt:'2026-03-01',observedAt:'2026-03-00',expectedFindings:0},
  {name:'invalid-review-date',reviewedAt:'2026-02-30',observedAt:'2026-02-28',expectedFindings:1},
  {name:'absent-observation-date',reviewedAt:'2026-03-01',observedAt:undefined,expectedFindings:0},
] as const;
const rows=[];
for(const c of cases){
 const basis=reviewBasis({status:'VISUAL_CONFIRMED',frames:[{frameTimeSeconds:100}],reviewedBy:'Synthetic reviewer',reviewedAt:c.reviewedAt,observedAt:c.observedAt});assert.ok(basis);
 const findings=auditEvidenceBasis([{id:'synthetic',basis} as never]);assert.equal(findings.length,c.expectedFindings,c.name);
 const confidence=deriveConfidence(basis);assert.equal(confidence,'HIGH');
 rows.push({name:c.name,basis:{reviewedBy:basis.reviewedBy,reviewedAt:basis.reviewedAt,observedAt:basis.observedAt??null,unrecorded:basis.unrecorded},confidence,findings});
}
console.log(JSON.stringify({node:process.version,scope:'synthetic pure-function producer / confidence / auditor; not integration or actual ledger',rows},null,2));
