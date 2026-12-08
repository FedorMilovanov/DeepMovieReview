import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { theTrumanShowCanonicalPackage as original } from './src/data/films/the-truman-show-canonical';
import { illustrationFacts } from './src/data/film-illustrations';
import { getProductionDossier } from './src/data/films/production-dossiers';
import { theTrumanShowProductionDossier } from './src/data/films/the-truman-show-production';
import { trumanMeasurementMetadata, trumanMeasuredDigitStrings } from './src/data/films/the-truman-show-master-windows';
import { productionClaimValidationMap } from './src/lib/film-investigation-integrity';
import { assertValidFilmRegistry, validateFilmPackage } from './src/lib/film-package-integrity';
import { auditEvidenceBasis } from './src/lib/evidence-audit';
import { reviewBasis } from './src/lib/evidence-review';
import { ClaimLedgerNote } from './src/components/claim-ledger-note';
const options = {resolveArticleMeasurement: (ref:any,slug:string) => slug==='the-truman-show'?trumanMeasurementMetadata(ref):undefined, articleMeasuredValues:trumanMeasuredDigitStrings, resolveArticleContextSources:()=>new Set(theTrumanShowProductionDossier.sources.map(x=>x.id)),resolveProductionClaims:(slug:string)=>productionClaimValidationMap(getProductionDossier(slug)),resolveIllustration:illustrationFacts};
const pkg=structuredClone(original); const record=pkg.evidence!.find(x=>x.timestampSeconds!==undefined)!;
const second=record.timestampSeconds!;
console.log('evidence',record.id,'second',second,'baseline errors',validateFilmPackage(pkg,options).length);
assertValidFilmRegistry([pkg],options);
for (const [label,reviewedAt,observedAt] of [['valid','2026-03-01','2026-02-28'],['invalid-review','2026-02-30','2026-02-28'],['invalid-observation','2026-03-01','2026-02-30']]) {
 record.basis=reviewBasis({status:'VISUAL_CONFIRMED',frames:[{frameTimeSeconds:second}],reviewedBy:'Synthetic reviewer',reviewedAt,observedAt},second)!;
 const findings=auditEvidenceBasis([record]); const errors=validateFilmPackage(pkg,options); let registry='PASS';try{assertValidFilmRegistry([pkg],options)} catch {registry='FAIL'}
 const html=renderToStaticMarkup(<ClaimLedgerNote stated="HIGH" support={{evidenceIds:[record.id]}} evidenceById={new Map([[record.id,record]])}/>);
 console.log(JSON.stringify({label,findings,validationErrors:errors.length,registry,html}));
 assert.equal(errors.length,0); assert.equal(registry,'PASS'); assert.match(html,/проверки это подтверждают/);
 if(label==='valid') assert.equal(findings.length,0); if(label==='invalid-review') assert.ok(findings.some(f=>f.code==='signature-malformed')); if(label==='invalid-observation') assert.equal(findings.length,0);
}
