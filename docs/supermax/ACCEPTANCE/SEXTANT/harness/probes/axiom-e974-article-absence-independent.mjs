// Exact AXIOM overlay validator, synthetic whole-article controls.
// Bundle src/lib/film-article-integrity.ts from the overlay with esbuild (Node platform,
// ESM, its tsconfig); pass absolute bundle path. Exit 0 records the expected A/B,
// including known acceptance of unsupported claims; it is NOT a product pass.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const file=process.argv[2];if(!file)throw new Error('bundle path required');
const {validateFilmArticle}=await import(pathToFileURL(resolve(file)));
const examples=[
 ['picture-frame','frame-sweep','picture','accept'],
 ['sound-audio','audio-audit','sound','accept'],
 ['sound-running-time-without-time','running-time','sound','accept'],
 ['missing-basis',undefined,'sound','reject'],
 ['sound-frame','frame-sweep','sound','reject'],
 ['picture-audio','audio-audit','picture','reject'],
 // Deliberately invalid JS values: TS source normally rejects these.
 ['invented-basis','unicorn','picture','accept'],
 ['invented-modality','frame-sweep','silence','accept'],
 ['boolean-basis',true,'sound','accept'],
 ['object-modality','frame-sweep',{kind:'sound'},'accept'],
];
const rows=[];
for(const [name,basis,modality,expected] of examples){
 const sections=[1,2,3].map(n=>({id:`section-${n}`,number:n,spoilerLevel:'FULL',eyebrow:'x',heading:'x',blocks:[
  {kind:'paragraph',id:`prose-${n}`,text:'Проверенное редакционное рассуждение. '.repeat(20)},
  {id:`corrections-${n}`,kind:'corrections',caption:'corrections',contentSpoilerLevel:'NONE',rows:[{id:`row-${n}`,commonClaim:'the film contains this unspecified scene',onScreen:'it is missing',contentSpoilerLevel:'NONE',absentFromMaster:true,absenceBasis:basis,absenceOf:modality}]}
 ]}));
 const article={id:'a',kicker:'k',title:'t',standfirst:'s',edition:{sourceId:'s',measuredRuntimeSeconds:7200},byline:{author:'a',editorialRevision:'v1',draftedAt:'2026-01-01',reviewedAt:'2026-01-02',signatureBasis:'HUMAN'},sections};
 const context={edition:{state:'LOCKED',sourceId:'s',measuredRuntimeSeconds:7200},realFilm:true,published:true,evidenceById:new Map()};
 const errors=validateFilmArticle(article,context);
 assert.equal(errors.length===0,expected==='accept',`${name}: ${JSON.stringify(errors)}`);
 rows.push({name,basis: basis??null,modality,expected,errors});
}
console.log(JSON.stringify({node:process.version,syntheticContext:{published:true,realFilm:true,lockedRuntimeSeconds:7200,sections:3,evidenceRecords:0,measurements:0,absentBeatTimeProvided:false},rows},null,2));
