import {createServer} from 'node:http';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const {auditPreviewGate} = await import(pathToFileURL(resolve(process.argv[2])).href);
let kind = 'clean';
const server = createServer((req,res)=>{
  if(req.url==='/films'){res.writeHead(200,{'content-type':'text/html'});res.end(kind==='preview-on-home-500' ? 'Шоу Трумана Форсаж' : 'Шоу Трумана');return;}
  if(req.url==='/films/the-fast-and-the-furious' && kind==='preview-on-home-500'){res.writeHead(200,{'content-type':'text/html'});res.end('Форсаж');return;}
  if(req.url==='/'){
    if(['home-500','preview-on-home-500'].includes(kind)){res.writeHead(500);res.end('synthetic error');return;}
    if(kind==='home-redirect'){res.writeHead(302,{location:'/elsewhere'});res.end();return;}
    res.writeHead(200,{'content-type':'text/html'});res.end(kind==='home-leak'?'Шоу Трумана Форсаж':'Шоу Трумана');return;
  }
  res.writeHead(404);res.end('not found');
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
try {
  const base=`http://127.0.0.1:${server.address().port}`;
  for(const [test,expect,expected] of [['clean','off',true],['home-leak','off',false],['home-500','off',true],['home-redirect','off',true],['preview-on-home-500','on',true]]){
    kind=test;const r=await auditPreviewGate(base,expect);assert.equal(r.ok,expected);console.log(JSON.stringify({test,expect,actual:r,expected}));
  }
}finally {server.close()}
