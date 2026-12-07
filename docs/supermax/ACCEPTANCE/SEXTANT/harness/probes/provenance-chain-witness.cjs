// Run in a compiled #160 archive or independently patched copy, with the
// repository's test-path-alias.cjs loaded. All mutations are in memory.
const assert=require('node:assert/strict');
const path=require('node:path');
const root=process.cwd(), req=(p)=>require(path.join(root,'.test-build','src',p+'.js'));
const film=req('data/film-registry').requireFilmPackageBySlug('the-truman-show');
const {validateFilmPackage}=req('lib/film-package-integrity');
const {reviewBasis}=req('lib/evidence-review');
const {isSpoilerLevel,canRevealSpoiler}=req('lib/spoilers');
const {trumanMeasurementMetadata,trumanMeasuredDigitStrings}=req('data/films/the-truman-show-master-windows');
const {getProductionDossier}=req('data/films/production-dossiers');
const {productionClaimValidationMap}=req('lib/film-investigation-integrity');
const {illustrationFacts}=req('data/film-illustrations');
const opts={resolveArticleMeasurement:(ref,slug)=>slug==='the-truman-show'?trumanMeasurementMetadata(ref):undefined,articleMeasuredValues:trumanMeasuredDigitStrings,
 resolveArticleContextSources:slug=>{const d=getProductionDossier(slug);return d?new Set(d.sources.map(x=>x.id)):undefined},
 resolveProductionClaims:slug=>productionClaimValidationMap(getProductionDossier(slug)),resolveIllustration:illustrationFacts};
const originalErrors=validateFilmPackage(film,opts);assert.deepEqual(originalErrors,[],'unmodified registered film must validate with real registry resolvers');
const results=[];function trial(name,mutate){const copy=structuredClone(film);mutate(copy);const errors=validateFilmPackage(copy,opts);results.push({name,errors});}
const evidence=f=>f.evidence.find(x=>x.id==='truman-ev-daycount');
const source=f=>f.modules.find(x=>x.kind==='sources-method').sources.find(x=>x.id==='truman-src-target');
trial('unsupported-material',f=>{evidence(f).basis.material='unreviewed-video'});
trial('seen-outside-recorded-observations',f=>{evidence(f).basis={material:'frames',outcome:'seen',observations:2,window:{from:10,to:20},observationTimes:[10,20],anchorRelation:'outside'}});
trial('listed-without-observation-times',f=>{const b=evidence(f).basis;delete b.observationTimes;b.anchorRelation='listed'});
trial('valid-approximate-clip-frame',f=>{const t=evidence(f).timestampSeconds;evidence(f).basis={material:'clip-frames',outcome:'seen',observations:1,window:{from:t,to:t},windowApproximate:true}});
trial('valid-subtitle-unrecorded-reviewer',f=>{const t=evidence(f).timestampSeconds;evidence(f).basis={material:'subtitle-track',outcome:'subtitle',observations:1,window:{from:t,to:t},unrecorded:['reviewer']}});
trial('valid-pending-frame-outside-window',f=>{evidence(f).basis={material:'frames',outcome:'pending',observations:2,window:{from:10,to:20},observationTimes:[10,20],anchorRelation:'outside',unrecorded:['reviewer','date']}});
trial('source-control-char-authority',f=>{source(f).href='/\t/attacker.invalid/file'});
trial('source-valid-encoded-local',f=>{source(f).href='/docs/film%20notes'});
trial('lowercase-scene-spoiler',f=>{f.scenes[0].spoilerLevel='none'});
trial('canonical-scene-spoiler',f=>{f.scenes[0].spoilerLevel='NONE'});
const statuses=[];for(const status of ['VISUAL_CONFIRMED','TRANSCRIPT_CONFIRMED','PENDING_LOCAL_REVIEW','CONTRADICTED','UNREVIEWED','constructor'])for(const frames of [[],[{frameTimeSeconds:163.9}]]){
 try{const v=reviewBasis({status,frames},163.9);statuses.push({status,count:frames.length,result:v??null})}catch(e){statuses.push({status,count:frames.length,error:e.message})}}
const spoilers={canonical:isSpoilerLevel('NONE'),lowercase:isSpoilerLevel('none'),revealValid:canRevealSpoiler('FULL','NONE'),revealBlocked:canRevealSpoiler('NONE','FULL')};
const url=new URL('/\t/attacker.invalid/file','https://app.invalid/');
const by=name=>results.find(x=>x.name===name).errors;
for(const name of ['valid-approximate-clip-frame','valid-subtitle-unrecorded-reviewer','valid-pending-frame-outside-window','source-valid-encoded-local','canonical-scene-spoiler'])assert.deepEqual(by(name),[],name);
assert.equal(spoilers.canonical,true);assert.equal(spoilers.revealValid,true);assert.equal(spoilers.revealBlocked,false);
assert.equal(url.origin,'https://attacker.invalid');
for(const status of ['VISUAL_CONFIRMED','TRANSCRIPT_CONFIRMED','PENDING_LOCAL_REVIEW','CONTRADICTED']){
 assert.equal(statuses.find(x=>x.status===status&&x.count===0).result,null);
 assert.equal(statuses.find(x=>x.status===status&&x.count===1).result.outcome,({VISUAL_CONFIRMED:'seen',TRANSCRIPT_CONFIRMED:'subtitle',PENDING_LOCAL_REVIEW:'pending',CONTRADICTED:'refused'})[status]);
}
if(process.env.EXPECT_VARIANT==='base'){
 for(const name of ['unsupported-material','seen-outside-recorded-observations','listed-without-observation-times','source-control-char-authority'])assert.deepEqual(by(name),[],name);
 assert.equal(spoilers.lowercase,true);assert.ok(!by('lowercase-scene-spoiler').some(x=>x.includes('canonical spoiler level')));
 for(const s of statuses.filter(x=>['UNREVIEWED','constructor'].includes(x.status)))assert.ok(!s.error);
}else if(process.env.EXPECT_VARIANT==='after'){
 assert.ok(by('unsupported-material').some(x=>x.includes('material must name')));
 assert.ok(by('seen-outside-recorded-observations').some(x=>x.includes('outside the recorded window')));
 assert.ok(by('listed-without-observation-times').some(x=>x.includes('requires observationTimes')));
 assert.ok(by('source-control-char-authority').some(x=>x.includes('source href')));
 assert.equal(spoilers.lowercase,false);assert.ok(by('lowercase-scene-spoiler').some(x=>x.includes('canonical spoiler level')));
 for(const s of statuses.filter(x=>['UNREVIEWED','constructor'].includes(x.status)))assert.match(s.error,/status must name/);
}else throw new Error('EXPECT_VARIANT must be base or after');
console.log(JSON.stringify({originalErrors,results,statuses,spoilers,normalizedSyntheticUrl:{origin:url.origin,href:url.href}},null,2));
