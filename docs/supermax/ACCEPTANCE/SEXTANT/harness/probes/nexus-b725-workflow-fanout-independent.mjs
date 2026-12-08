// Execute the exact donor workflow fragment under GitHub's bash -e -o pipefail,
// replacing only external audit processes and tee with controlled test doubles.
// node nexus-b725-workflow-fanout-independent.mjs /absolute/path/to/ci.yml
import {readFileSync,writeFileSync,mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';import assert from 'node:assert/strict';
const file=process.argv[2];assert.ok(file,'workflow path required');const workflow=readFileSync(resolve(file),'utf8');
const start=workflow.indexOf('          engine_failures=()');const end=workflow.indexOf('\n      - name: Preserve interrupted reader diagnostics',start);assert.ok(start>=0&&end>start);
const fragment=workflow.slice(start,end).replace(/^          /gm,'');
const root=mkdtempSync(join(tmpdir(),'sextant-fanout-'));const bin=join(root,'bin');mkdirSync(bin);
try {
 writeFileSync(join(root,'workflow.sh'),fragment);
 writeFileSync(join(bin,'timeout'),`#!/bin/bash\nargs="$*"\nkind=unknown; engine=none\ncase "$args" in *reader-regression.mjs*) kind=reader;; *mobile-path-audit.mjs*) kind=mobile;; *reading-quality-audit.mjs*) kind=reading;; *inspect-reading-pdf.py*) kind=pdf;; esac\nfor e in chromium firefox webkit; do case "$args" in *"$e"*) engine="$e";; esac; done\nprintf '%s:%s\\n' "$kind" "$engine" >> "$EVENTS"\ncase ",$FAILURES," in *",$kind:$engine,"*) exit 17;; esac\nexit 0\n`,{mode:0o755});
 writeFileSync(join(bin,'node'),`#!/bin/bash\nprintf 'browser:all\\n' >> "$EVENTS"\nexit 0\n`,{mode:0o755});
 writeFileSync(join(bin,'tee'),`#!/bin/bash\ncat >/dev/null\ns=$?\ncase "$1" in *dmr-reader-chromium.log) if [[ "$FAIL_TEE" == 1 ]]; then exit 29; fi;; esac\nexit "$s"\n`,{mode:0o755});
 const cases=[
  {name:'all-success',fails:'',tee:false,exit:0,contains:['reader:webkit','reading:webkit','pdf:chromium','browser:all']},
  {name:'reader-chromium-fails',fails:'reader:chromium',tee:false,exit:1,contains:['reader:firefox','reader:webkit','pdf:chromium','browser:all']},
  {name:'reader-and-mobile-chromium-fail',fails:'reader:chromium,mobile:chromium',tee:false,exit:17,contains:['reader:chromium','mobile:chromium'],missing:['reader:firefox','pdf:chromium','browser:all']},
  {name:'reading-chromium-fails',fails:'reading:chromium',tee:false,exit:17,contains:['reading:chromium'],missing:['reader:firefox','pdf:chromium','browser:all']},
  {name:'pdf-fails',fails:'pdf:chromium',tee:false,exit:17,contains:['pdf:chromium'],missing:['reader:firefox','browser:all']},
  {name:'tee-only-fails',fails:'',tee:true,exit:29,contains:['reader:chromium'],missing:['mobile:chromium','browser:all']},
  {name:'reader-and-tee-both-fail',fails:'reader:chromium',tee:true,exit:1,contains:['reader:webkit','browser:all']},
 ];
 const results=[];
 for(const c of cases){const eventsPath=join(root,`${c.name}.events`);writeFileSync(eventsPath,'');const run=spawnSync('bash',['--noprofile','--norc','-e','-o','pipefail',join(root,'workflow.sh')],{encoding:'utf8',timeout:5000,env:{...process.env,PATH:`${bin}:${process.env.PATH}`,EVENTS:eventsPath,FAILURES:c.fails,FAIL_TEE:c.tee?'1':'0'}});const events=readFileSync(eventsPath,'utf8').trim().split('\n').filter(Boolean);assert.equal(run.status,c.exit,c.name);for(const x of c.contains)assert.ok(events.includes(x),`${c.name} missing ${x}`);for(const x of c.missing??[])assert.ok(!events.includes(x),`${c.name} unexpectedly has ${x}`);results.push({name:c.name,exit:run.status,events,reportedTeeError:run.stdout.includes('Could not record')});}
 assert.equal(results.find(x=>x.name==='tee-only-fails').reportedTeeError,true);
 assert.equal(results.find(x=>x.name==='reader-and-tee-both-fail').reportedTeeError,false);
 console.log(JSON.stringify({workflow:resolve(file),bashFlags:'--noprofile --norc -e -o pipefail',externalCommands:'stubbed; no real browser',results},null,2));
} finally {rmSync(root,{recursive:true,force:true});}
