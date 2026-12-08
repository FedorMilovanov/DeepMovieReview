// Independent boundary and output-alias controls for exact SPECTRUM CLI.
// All destructive-alias cases operate only on generated disposable PNGs.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {mkdirSync,readFileSync,writeFileSync,existsSync,symlinkSync,linkSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
const root=resolve(process.env.REPO_ROOT),out=resolve(process.env.OUTPUT_DIR);
mkdirSync(out,{recursive:true});const {PNG}=createRequire(join(root,'package.json'))('pngjs');
const cli=join(root,'scripts/inspect-anomaly-frame.mjs');
const png=new PNG({width:8,height:6});for(let y=0;y<6;y++)for(let x=0;x<8;x++)png.data.set([20+x,30+y,40,255],(y*8+x)*4);
for(const [x,y,a] of [[7,0,253],[2,1,254],[4,4,0],[7,5,128]])png.data[(y*8+x)*4+3]=a;
const bytes=PNG.sync.write(png),hash=b=>createHash('sha256').update(b).digest('hex');
const input=join(out,'fixture.png');writeFileSync(input,bytes);
const run=(...args)=>{const p=spawnSync(process.execPath,[cli,...args],{encoding:'utf8',timeout:10000});assert.equal(p.error,undefined);return {status:p.status,stdout:p.stdout,stderr:p.stderr};};
function oracle(rect){const first=[];let defective=0;const hist=new Map();for(let y=rect.y;y<rect.y+rect.height;y++)for(let x=rect.x;x<rect.x+rect.width;x++){const o=(y*8+x)*4,a=png.data[o+3];if(a!==255){defective++;hist.set(a,(hist.get(a)||0)+1);if(first.length<8)first.push({x,y,alpha:a,rgb:[...png.data.slice(o,o+3)]});}}return {sampled:rect.width*rect.height,defective,first,hist:[...hist].sort((a,b)=>b[1]-a[1]||a[0]-b[0]).map(([alpha,count])=>({alpha,count}))};}
const results=[];const valid=[['full',null,{x:0,y:0,width:8,height:6}],['clean','0,1,1,1',{x:0,y:1,width:1,height:1}],['single-defect','2,1,1,1',{x:2,y:1,width:1,height:1}],['right-edge','7,0,1,6',{x:7,y:0,width:1,height:6}],['bottom-right','7,5,1,1',{x:7,y:5,width:1,height:1}],['left-half','0,0,4,6',{x:0,y:0,width:4,height:6}],['full-rect','0,0,8,6',{x:0,y:0,width:8,height:6}]];
for(const [name,value,rect] of valid){const r=run(input,...(value===null?[]:['--rect',value]));const p=JSON.parse(r.stdout),o=oracle(rect);assert.equal(r.status,o.defective?1:0,name);assert.deepEqual(p.sampleRect,rect);assert.equal(p.sampled,o.sampled);assert.equal(p.defective,o.defective);assert.deepEqual(p.alphaHistogram,o.hist);assert.deepEqual(p.firstPixels,o.first);assert.equal(p.verdicts.leakVote,'not-assessed-by-this-profiler');results.push({name,status:r.status,profile:p,oracle:o});}
const invalid=[['negative','-1,1,2,1'],['fractional','1.5,1,1,1'],['outside','20,1,2,1'],['partly-outside','7,0,2,1'],['empty','2,1,0,1'],['malformed','bad,1,2,1'],['too-large','9007199254740992,0,1,1'],['overflow-sum','9007199254740991,0,1,1'],['trailing','0,0,1,1,'],['empty-field','0,,1,1'],['negative-zero','-0,0,1,1']];
for(const [name,rect] of invalid){const report=join(out,`invalid-${name}.json`);rmSync(report,{force:true});const r=run(input,'--rect',rect,'--json',report);assert.equal(r.status,2,name);assert.equal(r.stdout,'');assert.equal(existsSync(report),false);results.push({name,status:r.status,stderr:r.stderr,reportCreated:existsSync(report)});}
for(const [name,args] of [['missing-rect',['--rect']],['missing-json',['--json']],['duplicate-rect',['--rect','0,0,1,1','--rect','0,0,1,1']],['unknown',['--bogus']]]){const r=run(input,...args);assert.equal(r.status,2,name);assert.equal(r.stdout,'');results.push({name,status:r.status,stderr:r.stderr});}
const output=join(out,'separate-report.json');const separate=run(input,'--json',output);assert.equal(separate.status,1);assert.deepEqual(JSON.parse(readFileSync(output,'utf8')),JSON.parse(separate.stdout));assert.equal(hash(readFileSync(input)),hash(bytes));results.push({name:'separate-report',status:separate.status,inputHash:hash(readFileSync(input))});
const cleanImage=new PNG({width:8,height:6});cleanImage.data.set(png.data);for(let i=3;i<cleanImage.data.length;i+=4)cleanImage.data[i]=255;const cleanBytes=PNG.sync.write(cleanImage);
function aliasCase(kind,clean=false){const name=kind+(clean?'-clean':'');const dir=join(out,`alias-${name}`);mkdirSync(dir,{recursive:true});const f=join(dir,'source.png'),alias=join(dir,'alias.png');rmSync(f,{force:true});rmSync(alias,{force:true});const original=clean?cleanBytes:bytes;writeFileSync(f,original);if(kind==='symlink-output'||kind==='symlink-input')symlinkSync(f,alias);if(kind==='hardlink-output')linkSync(f,alias);const inputArg=kind==='symlink-input'?alias:f;const outputArg=kind==='direct'?f:kind==='symlink-input'?f:alias;const r=run(inputArg,'--json',outputArg);const after=readFileSync(f);return {name,status:r.status,stderr:r.stderr,stdout:r.stdout,beforeHash:hash(original),afterHash:hash(after),sourceUnchanged:hash(after)===hash(original),afterPrefix:after.subarray(0,32).toString('utf8')};}
for(const kind of ['direct','symlink-output','symlink-input','hardlink-output'])results.push(aliasCase(kind));
for(const kind of ['direct','symlink-output','hardlink-output'])results.push(aliasCase(kind,true));
const get=n=>results.find(r=>r.name===n);for(const name of ['direct','direct-clean']){assert.equal(get(name).status,2);assert.equal(get(name).sourceUnchanged,true);}
for(const name of ['symlink-output','symlink-input','hardlink-output','symlink-output-clean','hardlink-output-clean']){const r=get(name);assert.equal(r.status,process.env.EXPECT_ALIAS_REJECTED==='1'?2:name.endsWith('-clean')?0:1,name);assert.equal(r.sourceUnchanged,process.env.EXPECT_ALIAS_REJECTED==='1',name);if(process.env.EXPECT_ALIAS_REJECTED!=='1')assert.match(r.afterPrefix,/^\{/);}
writeFileSync(join(out,'results.json'),JSON.stringify({root,node:process.version,fixtureSha256:hash(bytes),results},null,2));
for(const r of results)console.log(JSON.stringify({name:r.name,status:r.status,sampled:r.profile?.sampled,defective:r.profile?.defective,sourceUnchanged:r.sourceUnchanged,beforeHash:r.beforeHash,afterHash:r.afterHash,reportCreated:r.reportCreated,stderr:r.stderr}));
