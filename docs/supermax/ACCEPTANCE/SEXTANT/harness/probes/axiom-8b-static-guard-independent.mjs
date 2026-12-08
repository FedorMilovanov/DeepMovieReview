// Synthetic source trees: node <probe> /absolute/path/to/exact/assert-static-preview-routes.mjs
import assert from 'node:assert/strict';import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';import {join,dirname,resolve} from 'node:path';import {tmpdir} from 'node:os';import {pathToFileURL} from 'node:url';
const modulePath=process.argv[2];assert.ok(modulePath);const {findStaticPreviewReads}=await import(pathToFileURL(resolve(modulePath)));const root=mkdtempSync(join(tmpdir(),'sextant-guard-'));
const write=(name,source)=>{let p=join(root,name);mkdirSync(dirname(p),{recursive:true});writeFileSync(p,source);return p};
try{write('src/data/gate.ts','export const isPreviewContentEnabled = () => process.env.DMR_PREVIEW_CONTENT_ENABLED === "true";\n');
 const cases=[
  {name:'direct-positive',file:'src/app/a/page.tsx',source:'export default function P() { return process.env.DMR_PREVIEW_CONTENT_ENABLED }',expected:1},
  {name:'transitive-double-quote-positive',file:'src/app/b/page.tsx',source:'import { isPreviewContentEnabled } from "@/data/gate"; export default function P() { return isPreviewContentEnabled() }',expected:1},
  {name:'forced-dynamic-expected-exclusion',file:'src/app/c/page.tsx',source:'export const dynamic = "force-dynamic"; export default function P() { return process.env.DMR_PREVIEW_CONTENT_ENABLED }',expected:0},
  {name:'force-static-false-negative',file:'src/app/d/page.tsx',source:'export const dynamic = "force-static"; export default function P() { return process.env.DMR_PREVIEW_CONTENT_ENABLED }',expected:0},
  {name:'single-quoted-import-false-negative',file:'src/app/e/page.tsx',source:"import { isPreviewContentEnabled } from '@/data/gate'; export default function P() { return isPreviewContentEnabled (); }",expected:0},
  {name:'prerendered-dynamic-segment-false-negative',file:'src/app/films/[slug]/making/page.tsx',source:'export const dynamicParams = false; export async function generateStaticParams() { return [{ slug: "draft" }] }; export default function P() { return process.env.DMR_PREVIEW_CONTENT_ENABLED }',expected:0},
 ];
 let rows=cases.map(c=>{const page=write(c.file,c.source);const violations=findStaticPreviewReads([page],root);assert.equal(violations.length,c.expected,c.name);return {name:c.name,file:c.file,violations:violations.length};});console.log(JSON.stringify({guard:resolve(modulePath),kind:'synthetic sources, guard only; not a Next.js build',rows},null,2));
}finally{rmSync(root,{recursive:true,force:true})}
