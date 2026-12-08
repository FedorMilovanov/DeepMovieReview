// Isolated synthetic reporter controls; arg = absolute report-interrupted-reader.mjs.
// Reports escaped stdout size, not a claim about GitHub-hosted truncation.
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
const script=resolve(process.argv[2]??'');assert.ok(process.argv[2],'reporter script path required');
const data=[['ascii','x'.repeat(6000)],['percent','%'.repeat(6000)],['cyrillic','я'.repeat(6000)],['escaped-newlines','\r\n'.repeat(3000)]];
const result=[];
for(const [name,body] of data){
 const cwd=mkdtempSync(join(tmpdir(),'sextant-diag-'));
 try{
  const file=join(cwd,'browser-audit/canonical-reader/report.json');mkdirSync(join(cwd,'browser-audit/canonical-reader'),{recursive:true});
  writeFileSync(file,JSON.stringify({revision:'synthetic',errors:[`BEGIN${body}END`]}));
  const out=execFileSync(process.execPath,[script],{cwd,encoding:'utf8',timeout:10000});
  const line=out.split('\n').find(x=>x.includes('browser-audit/canonical-reader/report.json'));assert.ok(line);
  assert.ok(line.includes('diagnostic truncated'));assert.ok(line.includes('BEGIN')&&line.includes('END'));
  result.push({name,characters:line.length,utf8Bytes:Buffer.byteLength(line),startsAsAnnotation:line.startsWith('::error title=Browser audit::'),hasHeadAndTail:true});
 }finally{rmSync(cwd,{recursive:true,force:true})}
}
assert.ok(result.find(x=>x.name==='percent').characters>4096);
assert.ok(result.find(x=>x.name==='cyrillic').utf8Bytes>4096);
console.log(JSON.stringify({node:process.version,source:'synthetic valid checkpoint JSON',hostedDeliveryMeasured:false,result},null,2));
