// node render-screen.mjs EXACT_CANDIDATE_ROOT OUTPUT_JSON
// Uses candidate's locked esbuild/React; instruments only the private component's export.
// All application rendering, provider defaults, data and projections remain real.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
const [rootArg, output] = process.argv.slice(2);
assert.ok(rootArg && output);
const root = resolve(rootArg), require = createRequire(join(root,'package.json'));
const { buildSync } = require('esbuild');
// Synchronous esbuild cannot use plugins: supply the single instrumented TSX as an alias file.
const component = join(root,'src/components/film-article/article-view.tsx');
const instrumented = join(root,'src/components/film-article/.salvage-caption-view.tsx');
const bundle = join(root,'.salvage-caption-bundle.cjs');
const code = `
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ArticleIllustration } from './src/components/film-article/.salvage-caption-view';
import { SceneStudy } from './src/components/film-study/scene-study';
import { ExperienceQualityProvider } from './src/components/experience/experience-quality-provider';
import { filmPackages } from './src/data/film-registry';
import { getArticleMeasurementBundle } from './src/data/article-measurements';
import { listSceneStudies, getSceneStudyStills, resolveStudyIllustration } from './src/data/scene-studies';
import { projectSceneStudy } from './src/lib/scene-study';
const illustrations = [], studies = [], gates = [];
for (const pkg of filmPackages) {
 for (const section of pkg.article?.sections ?? []) for (const block of section.blocks) {
  if (block.kind === 'illustration') illustrations.push({slug:pkg.film.slug,id:block.id,caption:block.caption,
   html:renderToStaticMarkup(<ArticleIllustration block={block}/>)});
 }
 const measurements=getArticleMeasurementBundle(pkg.film.slug);
 for (const config of listSceneStudies(pkg.film.slug)) {
  for (const stillsEnabled of [false,true]) {
   const context={formatTimecode:measurements.formatTimecode,stillsEnabled,stillsByKey:getSceneStudyStills(pkg.film.slug),
    resolveIllustration:resolveStudyIllustration,articleHref:'/films/'+pkg.film.slug,evidenceHrefBase:'/films/'+pkg.film.slug};
   for (const level of ['NONE','MINOR','MAJOR','ENDING','FULL']) {
    const p=projectSceneStudy(pkg,config,level,context); gates.push({slug:pkg.film.slug,id:config.id,stillsEnabled,level,state:p.state});
   }
   const projected=projectSceneStudy(pkg,config,'FULL',context);
   if(projected.state!=='ready')throw Error('registered study not ready');
   const study=projected.study;
   for(const beat of study.beats) {
    const selected={...study,beats:[beat,...study.beats.filter(b=>b.id!==beat.id)]};
    studies.push({slug:pkg.film.slug,id:study.id,beat:beat.id,stillsEnabled,hasStill:!!beat.still,
      html:renderToStaticMarkup(<ExperienceQualityProvider><SceneStudy study={selected}/></ExperienceQualityProvider>)});
   }
  }
 }
}
process.stdout.write(JSON.stringify({illustrations,studies,gates},null,2));
`;
try {
 writeFileSync(instrumented,readFileSync(component,'utf8')+'\nexport { ArticleIllustration };\n',{flag:'wx'});
 buildSync({stdin:{contents:code,resolveDir:root,loader:'tsx'},outfile:bundle,bundle:true,platform:'node',format:'cjs',
  packages:'external',jsx:'automatic',tsconfig:join(root,'tsconfig.json'),logLevel:'silent'});
 const result=execFileSync(process.execPath,[bundle],{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024});
 const data=JSON.parse(result); assert.ok(data.illustrations.length>0 && data.studies.length>0);
 writeFileSync(output,result+'\n');
 console.log(JSON.stringify({illustrations:data.illustrations.length,studyStates:data.studies.length,gateCases:data.gates.length}));
} finally {
 for (const file of [instrumented,bundle]) { try { unlinkSync(file); } catch(error) { if(error.code!=='ENOENT')throw error; } }
}
