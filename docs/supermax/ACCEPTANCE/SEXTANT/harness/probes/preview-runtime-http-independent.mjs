// Independent loopback HTTP evidence; mode enforces actual status + content controls.
// Usage: node preview-runtime-http-independent.mjs PORT MODE
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const port=Number(process.argv[2]);
const mode=process.argv[3];
assert(['preview-off','preview-on','public-off','public-on','dynamic-off','dynamic-on'].includes(mode));
const expectedDraft = ['preview-off','preview-on','dynamic-on'].includes(mode);
const expectedDynamic = ['preview-on','public-on','dynamic-on'].includes(mode);
const paths=['/','/films','/films/the-truman-show','/films/the-fast-and-the-furious','/films/the-fast-and-the-furious/making'];
for(const path of paths){
 const res=await fetch(`http://127.0.0.1:${port}${path}`,{redirect:'manual',headers:{accept:'text/html'}});
 const body=await res.text(); const scripts=[...body.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m=>m[1]);
 const markup=body.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
 const flight=scripts.filter(s=>s.includes('self.__next_f.push')).join('\n');
 const result={path,status:res.status,location:res.headers.get('location'),sha256:createHash('sha256').update(body).digest('hex'),publishedInMarkup:markup.includes('Шоу Трумана'),draftTitleInMarkup:markup.includes('Форсаж'),draftSlugInMarkup:markup.includes('the-fast-and-the-furious'),draftTitleInFlight:flight.includes('Форсаж'),draftSlugInFlight:flight.includes('the-fast-and-the-furious'),scriptCount:scripts.length};
 console.log(JSON.stringify(result));
 if(path==='/' || path==='/films') {
  assert.equal(res.status,200,`${mode} ${path} status`); assert.equal(result.publishedInMarkup,true,`${mode} ${path} published control`);
  assert.equal(result.draftTitleInMarkup,expectedDraft,`${mode} ${path} title`);
  assert.equal(result.draftSlugInFlight,expectedDraft,`${mode} ${path} payload`);
 } else if(path==='/films/the-truman-show') {assert.equal(res.status,200);assert.equal(result.publishedInMarkup,true);}
 else if(path==='/films/the-fast-and-the-furious') {assert.equal(res.status,expectedDynamic?200:404);assert.equal(result.draftTitleInMarkup,expectedDynamic);}
 // The chosen draft has no dossier, so this 404 is not evidence of a static-gate error.
 else if(path.endsWith('/making')) assert.equal(res.status,404);
}
