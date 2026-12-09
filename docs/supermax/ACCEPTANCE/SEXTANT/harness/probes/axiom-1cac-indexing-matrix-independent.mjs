// Four runtime servers from one exact build: 3216/17 public+index off/on; 3218/19 preview+index off/on.
// Run separately for each build; the output records observed HTTP and makes no release decision.
import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
const build=process.argv[2];assert.ok(build,'provide a build label');const rows=[];
for(const [port,preview,index] of [[3216,false,false],[3217,false,true],[3218,true,false],[3219,true,true]]){
  const endpoints={};for(const route of ['/robots.txt','/sitemap.xml','/','/methodology','/films','/films/the-truman-show','/films/the-fast-and-the-furious','/api/preview-cover-reel']){
    const r=await fetch(`http://127.0.0.1:${port}${route}`);const body=await r.text();const metas=[...body.matchAll(/<meta\s+name="(robots|googlebot)"\s+content="([^"]*)"\s*\/?\s*>/gi)].map(m=>({name:m[1],content:m[2]}));
    endpoints[route]={status:r.status,cacheControl:r.headers.get('cache-control'),sha256:createHash('sha256').update(body).digest('hex'),...(route==='/robots.txt'?{robots:body.trim()}:{}),...(route==='/sitemap.xml'?{urls:[...body.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1])}:{}),...(route.startsWith('/api/')?{entries:JSON.parse(body).entries.map(e=>({slug:e.slug,title:e.title}))}:{}),...(metas.length?{metas}:{}),...(!route.startsWith('/api/')&&route!=='/robots.txt'&&route!=='/sitemap.xml'?{hasDraftTitle:body.includes('Форсаж')}:{} )};
  }
  assert.equal(endpoints['/api/preview-cover-reel'].status,200);assert.equal(endpoints['/api/preview-cover-reel'].entries.length,preview?1:0);assert.match(endpoints['/api/preview-cover-reel'].cacheControl,/no-store/);rows.push({build,preview,index,port,endpoints});
}
console.log(JSON.stringify({scope:'exact 1cac local synthetic deploy config; not live site; indexing directives are not access control',rows},null,2));
