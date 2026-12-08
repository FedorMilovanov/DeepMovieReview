// Copy to donor checkout root and esbuild for Node CJS with --packages=external.
// Synthetic ledger only; no claim about a real published signature.
import React from 'react';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {reviewBasis} from './src/lib/evidence-review';
import {auditEvidenceBasis} from './src/lib/evidence-audit';
import {ClaimLedgerNote} from './src/components/claim-ledger-note';
const rows=[];
for(const [name,reviewedAt,observedAt] of [
 ['valid','2026-03-01','2026-02-28'],
 ['invalid-review-date','2026-02-30','2026-02-28'],
 ['review-before','2026-03-01','2026-03-02'],
 ['invalid-observation-date','2026-03-01','2026-02-30'],
] as const){
 const basis=reviewBasis({status:'VISUAL_CONFIRMED',frames:[{frameTimeSeconds:100}],reviewedBy:'Synthetic reviewer',reviewedAt,observedAt});assert.ok(basis);
 const findings=auditEvidenceBasis([{id:'synth',basis} as never]);
 const html=renderToStaticMarkup(<ClaimLedgerNote stated="HIGH" support={{evidenceIds:['synth']}} evidenceById={new Map([['synth',{basis}]])}/>);
 assert.ok(html.includes('data-derived="HIGH"')&&html.includes('проверки это подтверждают'));
 if(name==='invalid-review-date'||name==='review-before')assert.ok(findings.some(x=>x.code==='signature-malformed'));
 if(name==='valid'||name==='invalid-observation-date')assert.equal(findings.length,0);
 rows.push({name,findings,html});
}
console.log(JSON.stringify({scope:'synthetic component SSR; not published content, AT or full package acceptance',rows},null,2));
