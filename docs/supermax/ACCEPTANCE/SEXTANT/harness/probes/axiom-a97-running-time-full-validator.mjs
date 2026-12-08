// Synthetic whole-article controls: node probe <absolute bundle.mjs> original|lock-only.
// lock-only is an isolated diagnostic mutation, not a proposed integrated fix.
import assert from 'node:assert/strict';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
const [bundle,mode]=process.argv.slice(2);assert.ok(bundle&&['original','lock-only'].includes(mode));
const {validateFilmArticle}=await import(pathToFileURL(resolve(bundle)));
const cases=[
 {name:'audio-control',state:'LOCKED',basis:'audio-audit',source:'none'},
 {name:'locked-no-source',state:'LOCKED',basis:'running-time',source:'none'},
 {name:'locked-beyond-span',state:'LOCKED',basis:'running-time',source:'beyond'},
 {name:'locked-inside-span',state:'LOCKED',basis:'running-time',source:'inside'},
 {name:'locked-aggregate',state:'LOCKED',basis:'running-time',source:'aggregate'},
 {name:'identified-beyond-span',state:'MASTER_IDENTIFIED',basis:'running-time',source:'beyond'},
 {name:'unknown-basis',state:'LOCKED',basis:'unicorn',source:'none'},
];
const rows=[];
for(const c of cases){
 const ref={table:c.source==='aggregate'?'totals':'window',id:'synthetic'};
 const source=c.source==='none'?{}:{absenceSource:{kind:'measurement',measurement:ref}};
 const sections=[1,2,3].map(n=>({id:`sec-${n}`,number:n,spoilerLevel:'FULL',eyebrow:'x',heading:'x',blocks:[
  {kind:'paragraph',id:`p-${n}`,text:'Проверенное редакционное рассуждение. '.repeat(20)},
  {id:`corrections-${n}`,kind:'corrections',caption:'corrections',contentSpoilerLevel:'NONE',rows:[{id:`row-${n}`,commonClaim:'synthetic beat exists',onScreen:'synthetic beat absent',contentSpoilerLevel:'NONE',absentFromMaster:true,absenceBasis:c.basis,absenceOf:'sound',...source}]}
 ]}));
 const article={id:'a',kicker:'k',title:'t',standfirst:'s',edition:{sourceId:'s',measuredRuntimeSeconds:7200},byline:{author:'synthetic',editorialRevision:'v1',draftedAt:'2026-01-01',reviewedAt:'2026-01-02',signatureBasis:'HUMAN'},sections};
 const range=c.source==='beyond'?{kind:'span',from:7300,to:7360}:c.source==='inside'?{kind:'span',from:1200,to:1260}:{kind:'aggregate'};
 const context={edition:{state:c.state,sourceId:'s',measuredRuntimeSeconds:7200},realFilm:true,published:true,evidenceById:new Map(),sceneById:new Map(),resolveMeasurement:()=>({spoilerLevel:'NONE',context:range})};
 const errors=validateFilmArticle(article,context);rows.push({name:c.name,errors});
 const count=(fragment)=>errors.filter(x=>x.includes(fragment)).length;
 if(c.name==='audio-control')assert.equal(errors.length,0);
 if(c.name==='unknown-basis')assert.equal(count('not a known basis'),3);
 if(c.name==='identified-beyond-span')assert.equal(count('requires a LOCKED edition'),1);
 if(mode==='original'&&c.state==='LOCKED'&&c.basis==='running-time')assert.equal(count('needs a locked edition with a measured runtime'),3,c.name);
 if(mode==='lock-only'&&['locked-no-source','locked-beyond-span','locked-aggregate'].includes(c.name))assert.deepEqual(errors,[],c.name);
 if(mode==='lock-only'&&c.name==='locked-inside-span')assert.equal(count('inside the measured runtime'),3);
}
console.log(JSON.stringify({mode,synthetic:{runtime:7200,threeSections:true,published:true,realFilm:true,sourceResolver:'test stub'},rows},null,2));
