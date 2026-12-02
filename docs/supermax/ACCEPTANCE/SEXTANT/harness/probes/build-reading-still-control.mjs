// Build a scratch-only copy of the pinned audit with popup URL wait and optional image corruption.
// Source and output are explicit. Never modifies the source or production files.
import fs from 'node:fs'; import crypto from 'node:crypto';
const [source,out]=process.argv.slice(2); if(!source||!out)throw Error('source and output required');
let text=fs.readFileSync(source,'utf8');
const replaceOne=(a,b)=>{if(text.split(a).length!==2)throw Error(`expected exactly one match: ${a}`);text=text.replace(a,b)};
const sha=s=>crypto.createHash('sha256').update(s).digest('hex'); const original=sha(text);
replaceOne('  const lifecycle = { phase: "active" };',`  if (process.env.SEXTANT_STILL_MODE === "corrupt") {
    await page.route("**/film-stills/**", async route => {
      requireLog({event:"corrupt-response",label,url:route.request().url(),resourceType:route.request().resourceType()});
      await route.fulfill({status:200,contentType:"image/avif",body:"SEXTANT synthetic corrupt image bytes"});
    });
  }
  const lifecycle = { phase: "active" };`);
replaceOne('    await waitForQuiet();\n    return result;',`    await waitForQuiet();
    const imageSnapshot = await page.evaluate(() => [...document.images].filter(img => (img.currentSrc || img.src).includes("/film-stills/")).map(img => ({src:img.currentSrc || img.src,complete:img.complete,naturalWidth:img.naturalWidth,renderedWidth:img.getBoundingClientRect().width,renderedHeight:img.getBoundingClientRect().height})));
    requireLog({event:"after-drain",label,url:page.url(),images:imageSnapshot});
    return result;`);
replaceOne('        await newPage.waitForLoadState("domcontentloaded");',`        await newPage.waitForURL(u => u.origin === new URL(base).origin && u.pathname === article && u.hash === hash && u.searchParams.get("spoilers") === "NONE", {timeout:10000});
        await newPage.waitForLoadState("domcontentloaded");`);
text=`import {appendFileSync as sextantAppend} from "node:fs";\nconst requireLog = data => sextantAppend(process.env.SEXTANT_STILL_LOG, JSON.stringify(data)+"\\n");\n`+text;
fs.writeFileSync(out,text); console.log(JSON.stringify({source,original,output:out,outputSha256:sha(text),changes:['popup wait for exact intended destination','optional corrupt 200 film-stills routes','passive post-drain image snapshot'],warning:'instrumented scratch audit; not an unmodified full audit'}));
