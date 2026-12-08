// Deterministic rename-boundary controls, exact SPECTRUM CLI. NODE_OPTIONS
// preloads a test hook only in disposable child processes and generated files.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync,readFileSync,readdirSync,symlinkSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
const root=resolve(process.env.REPO_ROOT),out=resolve(process.env.OUTPUT_DIR);mkdirSync(out,{recursive:true});
const {PNG}=createRequire(join(root,'package.json'))('pngjs');const image=new PNG({width:3,height:2});for(let i=0;i<6;i++)image.data.set([11,22,33,255],i*4);const png=PNG.sync.write(image);
const hash=x=>createHash('sha256').update(x).digest('hex'),cli=join(root,'scripts/inspect-anomaly-frame.mjs');
const hook=join(out,'hook.mjs');writeFileSync(hook,`import fs from 'node:fs';\nimport {syncBuiltinESMExports} from 'node:module';\nconst rename=fs.renameSync;\nfs.renameSync=function(from,to){if(to===process.env.RACE_REPORT){fs.writeFileSync(process.env.RACE_RECEIPT,JSON.stringify({from,to,mode:process.env.RACE_MODE}));if(process.env.RACE_MODE==='failure'){const e=new Error('controlled rename failure');e.code='EACCES';throw e;}try{fs.unlinkSync(to);}catch(e){if(e.code!=='ENOENT')throw e;}if(process.env.RACE_MODE==='symlink')fs.symlinkSync(process.env.RACE_SOURCE,to);if(process.env.RACE_MODE==='hardlink')fs.linkSync(process.env.RACE_SOURCE,to);}return rename.call(fs,from,to);};\nsyncBuiltinESMExports();\n`);
let results=[];
for(const mode of ['new','existing','symlink-swap','hardlink-swap','rename-failure','symlink-parent']){
 const dir=join(out,mode);mkdirSync(dir,{recursive:true});const source=join(dir,'source.png'),report=join(dir,'report.json'),receipt=join(dir,'hook-receipt.json');writeFileSync(source,png);
 if(mode==='existing'||mode==='rename-failure')writeFileSync(report,'pre-existing report\n');
 let reportArg=report;
 if(mode==='symlink-parent'){const parentAlias=join(out,'parent-link');try{symlinkSync(dir,parentAlias);}catch(e){if(e.code!=='EEXIST')throw e;}reportArg=join(parentAlias,'report.json');}
 const race=mode.endsWith('-swap')||mode==='rename-failure';const env={...process.env};
 if(race){env.NODE_OPTIONS=`--import=${hook}`;env.RACE_REPORT=report;env.RACE_SOURCE=source;env.RACE_RECEIPT=receipt;env.RACE_MODE=mode==='rename-failure'?'failure':mode.split('-')[0];}
 const p=spawnSync(process.execPath,[cli,source,'--json',reportArg],{encoding:'utf8',env,timeout:10000});assert.equal(p.error,undefined);
 const sourceHash=hash(readFileSync(source)),reportBytes=readFileSync(report),temporaryFiles=readdirSync(dir).filter(n=>n.startsWith('.report.json.')&&n.endsWith('.tmp'));
 assert.equal(sourceHash,hash(png),mode);assert.deepEqual(temporaryFiles,[],mode);
 if(mode==='rename-failure'){assert.equal(p.status,2);assert.equal(reportBytes.toString(),'pre-existing report\n');assert.match(p.stderr,/controlled rename failure/);}else{assert.equal(p.status,0,mode);assert.deepEqual(JSON.parse(reportBytes.toString()),JSON.parse(p.stdout));}
 let hookReceipt=null;if(race){hookReceipt=JSON.parse(readFileSync(receipt,'utf8'));assert.equal(hookReceipt.to,report);}
 results.push({mode,status:p.status,sourceHash,reportText:reportBytes.toString(),temporaryFiles,hookReceipt,stderr:p.stderr});
}
writeFileSync(join(out,'results.json'),JSON.stringify({root,node:process.version,results},null,2));console.log(JSON.stringify(results.map(({mode,status,sourceHash,temporaryFiles,hookReceipt,stderr})=>({mode,status,sourceHash,temporaryFiles,hookReceipt,stderr})),null,2));
