// Independent synthetic bounds controls against PRISM's profiler CLI and real
// rectangleContrast (diagnostic helper only; no WebKit/product claim).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
const root = resolve(process.env.REPO_ROOT), out = resolve(process.env.OUTPUT_DIR); mkdirSync(out, { recursive:true });
const { PNG } = createRequire(join(root, 'package.json'))('pngjs');
const { rectangleContrast } = await import(pathToFileURL(join(root, 'scripts/lib/contrast-pixels.mjs')));
const cli = join(root,'docs/61-AUDIT-EVIDENCE/arena-43849a52/tools/inspect-anomaly-frame.mjs');
const img = new PNG({width:8,height:6}); for(let i=0;i<8*6;i++) img.data.set([20,20,20,255],i*4);
for (const [x,y,a] of [[2,1,254],[7,5,128],[7,0,253]]) img.data[(y*8+x)*4+3]=a;
const png = join(out,'fixture.png');writeFileSync(png,PNG.sync.write(img));
const cases = [
  { name:'full', args:[], rect:{x:0,y:0,width:8,height:6}, sampled:48, defect:3, exit:1 },
  { name:'clean-integer', args:['--rect','0,1,1,1'], rect:{x:0,y:1,width:1,height:1}, sampled:1, defect:0, exit:0 },
  { name:'defect-integer', args:['--rect','2,1,1,1'], rect:{x:2,y:1,width:1,height:1}, sampled:1, defect:1, exit:1 },
  { name:'negative-x-alias', args:['--rect','-1,1,2,1'], rect:{x:-1,y:1,width:2,height:1}, sampled:2, defect:1, exit:1 },
  { name:'fractional-misalign', args:['--rect','1.5,1,1,1'], rect:{x:1.5,y:1,width:1,height:1}, sampled:1, defect:1, exit:1 },
  { name:'outside', args:['--rect','20,1,2,1'], rect:{x:20,y:1,width:2,height:1}, sampled:0, defect:0, exit:0 },
  { name:'zero-width', args:['--rect','2,1,0,1'], rect:{x:2,y:1,width:0,height:1}, sampled:0, defect:0, exit:0 },
  { name:'malformed', args:['--rect','bad,1,2,1'], rect:null, sampled:0, defect:0, exit:0 },
];
let results=[];
for (const c of cases) {
 const run=spawnSync(process.execPath,[cli,png,...c.args],{encoding:'utf8',timeout:10000});
 writeFileSync(join(out,`${c.name}.stdout.json`),run.stdout);writeFileSync(join(out,`${c.name}.stderr.txt`),run.stderr);
 const profile=JSON.parse(run.stdout);assert.equal(run.status,c.exit,c.name);assert.equal(profile.sampled,c.sampled,c.name);assert.equal(profile.defective,c.defect,c.name);
 let reference=null; if(c.rect) {const measured=rectangleContrast(img,c.rect,[255,255,255,1]);reference={sampled:measured.sampled,defective:measured.alphaDefects?.pixels??0,first:measured.alphaDefects?.first??null};}
 results.push({name:c.name,exit:run.status,profile,reference});
}
const by=n=>results.find(r=>r.name===n);
assert.equal(by('negative-x-alias').reference.defective,0); assert.equal(by('negative-x-alias').profile.firstPixels[0].alpha,253);
assert.equal(by('fractional-misalign').reference.sampled,2); assert.equal(by('fractional-misalign').reference.first.alpha,254); assert.equal(by('fractional-misalign').profile.firstPixels[0].alpha,20);
for (const name of ['outside','zero-width','malformed']) assert.equal(by(name).profile.verdicts.strictOpaqueGate,'pass');
const missing=spawnSync(process.execPath,[cli,png,'--rect'],{encoding:'utf8',timeout:10000});const missingReport=JSON.parse(missing.stdout);assert.equal(missingReport.sampled,48);assert.equal(missing.status,1);results.push({name:'missing-rect-argument',exit:missing.status,profile:missingReport});
writeFileSync(join(out,'results.json'),JSON.stringify({root,node:process.version,results},null,2));
for(const r of results)console.log(JSON.stringify({name:r.name,exit:r.exit,sampled:r.profile.sampled,defective:r.profile.defective,first:r.profile.firstPixels[0],reference:r.reference,verdict:r.profile.verdicts.strictOpaqueGate}));
