/* Synthetic HTTP controls, not an integrated-app or deployment audit.
 * Usage: node preview-status-6dbc-independent.mjs /absolute/path/to/exact-audit.mjs */
import { createServer } from 'node:http';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const {auditPreviewGate} = await import(pathToFileURL(resolve(process.argv[2])).href);
let mode = 'off', variant = 'clean';
const server = createServer((req,res) => {
  let status = 404, body = '404 / Не найдено';
  if (req.url === '/' || req.url === '/films') {status=200;body='Шоу Трумана';}
  if (mode === 'on') {
    if(req.url === '/films') body += ' Форсаж';
    for (const [path, marker] of [['/films/the-fast-and-the-furious','Форсаж'],['/films/pilot-film','Pilot Film'],['/films/second-fixture','Second Fixture']]) if(req.url===path){status=200;body=marker;}
  }
  if (variant === 'leak' && req.url === '/') body += ' Форсаж';
  if (variant === 'home-500' && req.url === '/') {status=500;body='synthetic error';}
  if (variant === 'home-302' && req.url === '/') {status=302;body='redirect';}
  if (variant === 'absent-bare-200' && req.url === '/films/pilot-film') {status=200;body='quiet wrong page';}
  if (variant === 'absent-soft-404' && req.url === '/films/pilot-film') {status=200;body='404 / Не найдено pilot-film';}
  res.writeHead(status, {'content-type':'text/html; charset=utf-8', ...(status===302?{location:'/elsewhere'}:{})});res.end(body);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
try {
  const rows=[];
  for (const [m,v,expected] of [['off','clean',true],['off','leak',false],['off','home-500',false],['off','home-302',false],['off','absent-bare-200',false],['off','absent-soft-404',true],['on','clean',true],['on','home-500',false],['on','home-302',false]]) {
    mode=m;variant=v;const result=await auditPreviewGate(`http://127.0.0.1:${server.address().port}`,mode);assert.equal(result.ok,expected,`${m} ${v}: ${JSON.stringify(result)}`);rows.push({mode,variant,expected,ok:result.ok,findings:result.findings});
  }
  console.log(JSON.stringify(rows,null,2));
} finally {server.close()}
