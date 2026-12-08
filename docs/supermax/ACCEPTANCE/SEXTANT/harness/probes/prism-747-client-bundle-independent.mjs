// Local production-build control: node probe URL ABSOLUTE_NEXT_STATIC_DIR baseline|candidate|control
// Reports markers and hash/counts only, never copies film payload into evidence.
import assert from 'node:assert/strict';
import {readdir,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const [origin,root,variant]=process.argv.slice(2);assert.ok(origin&&root);assert.ok(['baseline','candidate','control'].includes(variant));
const markers={draftSlug:'the-fast-and-the-furious',draftTitle:'Форсаж',draftPremise:'Полицейский Брайан О’Коннер под именем Брайана Спилнера',fixture:'Second renderer fixture'};
const res=await fetch(origin+'/');assert.equal(res.status,200);const html=await res.text();
const hrefs=[...new Set([...html.matchAll(/\/_next\/static\/chunks\/[^"'\s<>\\]+?\.js/g)].map(x=>x[0]))];assert.ok(hrefs.length,'homepage must reference browser JS');
const remote=[];for(const href of hrefs){const r=await fetch(origin+href);assert.equal(r.status,200,href);const text=await r.text();const hits=Object.keys(markers).filter(k=>text.includes(markers[k]));if(hits.length)remote.push({href,status:r.status,bytes:Buffer.byteLength(text),sha256:createHash('sha256').update(text).digest('hex'),hits});}
async function files(dir){const out=[];for(const ent of await readdir(dir,{withFileTypes:true})){const f=join(dir,ent.name);if(ent.isDirectory())out.push(...await files(f));else if(ent.isFile()&&f.endsWith('.js'))out.push(f);}return out;}
const paths=await files(root),local=[];for(const path of paths){const text=await readFile(path,'utf8');const hits=Object.keys(markers).filter(k=>text.includes(markers[k]));if(hits.length)local.push({relative:path.slice(root.length+1),bytes:Buffer.byteLength(text),sha256:createHash('sha256').update(text).digest('hex'),hits});}
const title=html.includes(markers.draftTitle),slug=html.includes(markers.draftSlug);assert.equal(title,false);assert.equal(slug,false);
if(variant==='candidate')for(const key of Object.keys(markers))assert.ok(remote.some(x=>x.hits.includes(key)),`missing ${key}`);else assert.equal(local.length,0,JSON.stringify(local));
console.log(JSON.stringify({variant,homepageStatus:res.status,homeContainsDraftTitle:title,homeContainsDraftSlug:slug,homepageReferencedJs:hrefs.length,allStaticJs:paths.length,remote,local},null,2));
