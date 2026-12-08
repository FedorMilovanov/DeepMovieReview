// Actual reporter executable A/B. Node24; args: absolute base reporter, patched reporter.
// No GitHub delivery is assumed. stderr may include unrelated absolute /tmp fixtures.
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
assert.equal(process.argv.length,4,'base and patched reporter paths required');
const [base,patch]=process.argv.slice(2).map(path=>resolve(path));
const cases=[
 ['percent-json',JSON.stringify({errors:['BEGIN'+'%'.repeat(6000)+'END']})],
 ['unicode-json',JSON.stringify({errors:['BEGIN'+'Ж🎬'.repeat(3000)+'END']})],
 ['mixed-raw','BEGIN'+'%\r\nЖ🎬'.repeat(2500)+'END'],
 ['small-json',JSON.stringify({errors:['BEGIN% Ж🎬END']})],
];
const rows=[];
for(const [label,body] of cases){
 const cwd=mkdtempSync(join(tmpdir(),'sextant-diag-ab-'));
 try{
  mkdirSync(join(cwd,'browser-audit/canonical-reader'),{recursive:true});writeFileSync(join(cwd,'browser-audit/canonical-reader/report.json'),body);
  for(const [variant,script] of [['base',base],['patch',patch]]){
   const stdout=execFileSync(process.execPath,[script],{cwd,encoding:'utf8',timeout:10000});
   const line=stdout.split('\n').find(x=>x.includes('browser-audit/canonical-reader/report.json'));assert.ok(line);assert.ok(line.startsWith('::error title=Browser audit::'));
   assert.ok(line.includes('BEGIN')&&line.includes('END'));assert.ok(!line.includes('\r')&&!line.includes('\n'));
   if(variant==='patch')assert.ok(!line.includes('\ufffd'));
   const bytes=Buffer.byteLength(line,'utf8');if(variant==='patch')assert.ok(bytes<=4096,`${label}: ${bytes}`);
   if(label==='small-json')assert.ok(!line.includes('diagnostic truncated'));
   else assert.ok(line.includes('diagnostic truncated'));
   rows.push({label,variant,bytes,characters:line.length,headAndTail:true,marker:line.includes('diagnostic truncated')});
  }
 }finally{rmSync(cwd,{recursive:true,force:true})}
}
for(const label of ['percent-json','unicode-json','mixed-raw'])assert.ok(rows.find(x=>x.label===label&&x.variant==='base').bytes>4096);
console.log(JSON.stringify({node:process.version,limitBytes:4096,hostedDeliveryMeasured:false,rows},null,2));
