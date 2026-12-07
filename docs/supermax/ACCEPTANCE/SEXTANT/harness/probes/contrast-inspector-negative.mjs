// Independent synthetic capture-manifest controls. This checks the diagnostic
// inspector only; it does not run the live rendered-contrast audit or WebKit.
import {createRequire} from 'node:module';import {createHash} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';import {join,resolve} from 'node:path';import {spawnSync} from 'node:child_process';
const repo=resolve(process.env.SPECTRUM_ROOT), dir=resolve(process.env.OUTPUT_DIR);mkdirSync(dir,{recursive:true});
const {PNG}=createRequire(join(repo,'package.json'))('pngjs');
function image(altered){const p=new PNG({width:2,height:2});for(let i=0;i<4;i++){p.data[4*i]=220;p.data[4*i+1]=220;p.data[4*i+2]=220;p.data[4*i+3]=255}if(altered)p.data[3]=254;return PNG.sync.write(p)}
const original=image(false),background=image(true),hash=b=>createHash('sha256').update(b).digest('hex');
writeFileSync(join(dir,'original.png'),original);writeFileSync(join(dir,'background.png'),background);
const rect=(x,y,width,height)=>({id:1,line:0,sample:{x,y,width,height},foreground:[0,0,0,1]});
const base={schema:'dmr-rendered-contrast-capture/v1',scan:'synthetic-control',browser:'synthetic',browserVersion:'none',tile:0,phase:'foreground-mask',status:'foreground-leak-check-complete',viewport:{width:2,height:2},original:{file:'original.png',sha256:hash(original)},background:{file:'background.png',sha256:hash(background)},leakedBoxIds:[]};
const cases=[
 {name:'sample-contains-alpha254',boxes:[rect(0,0,1,1)]},
 {name:'alpha-outside-valid-sample',boxes:[rect(1,1,1,1)]},
 {name:'sample-entirely-outside-frame',boxes:[rect(5,5,1,1)]},
 {name:'zero-width-sample',boxes:[rect(0,0,0,1)]},
 {name:'empty-boxes',boxes:[]},
 {name:'missing-leak-list',boxes:[rect(1,1,1,1)],missingLeakList:true},
 {name:'hash-mismatch',boxes:[rect(1,1,1,1)],badHash:true},
 {name:'failed-status',boxes:[rect(1,1,1,1)],failed:true},
];
const results=[];for(const item of cases){const manifest={...base,boxes:item.boxes};if(item.missingLeakList)delete manifest.leakedBoxIds;if(item.badHash)manifest.background={...manifest.background,sha256:'0'.repeat(64)};if(item.failed)manifest.status='background-validation-error';
 const path=join(dir,`${item.name}-capture.json`);writeFileSync(path,JSON.stringify(manifest,null,2));
 const run=spawnSync(process.execPath,[join(repo,'scripts/inspect-rendered-contrast-capture.mjs'),path],{encoding:'utf8',timeout:15000});
 let report=null;try{report=JSON.parse(run.stdout)}catch{}results.push({name:item.name,exit:run.status,signal:run.signal,stderr:run.stderr,report});
}
writeFileSync(join(dir,'results.json'),JSON.stringify({spectrumRoot:repo,node:process.version,results},null,2));
for(const r of results)console.log(JSON.stringify({case:r.name,exit:r.exit,integrity:r.report?.captureIntegrityPassed,pixels:r.report?.sampledRanges?.map(x=>x.checkedPixels),backgroundAlpha:r.report?.background?.alpha?.nonOpaquePixels,error:r.stderr.trim().split('\n')[0]}));
