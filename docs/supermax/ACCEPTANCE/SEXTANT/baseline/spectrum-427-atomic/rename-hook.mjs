import fs from 'node:fs';
import {syncBuiltinESMExports} from 'node:module';
const rename=fs.renameSync;
fs.renameSync=function(from,to){if(to===process.env.RACE_REPORT){fs.writeFileSync(process.env.RACE_RECEIPT,JSON.stringify({from,to,mode:process.env.RACE_MODE}));if(process.env.RACE_MODE==='failure'){const e=new Error('controlled rename failure');e.code='EACCES';throw e;}try{fs.unlinkSync(to);}catch(e){if(e.code!=='ENOENT')throw e;}if(process.env.RACE_MODE==='symlink')fs.symlinkSync(process.env.RACE_SOURCE,to);if(process.env.RACE_MODE==='hardlink')fs.linkSync(process.env.RACE_SOURCE,to);}return rename.call(fs,from,to);};
syncBuiltinESMExports();
