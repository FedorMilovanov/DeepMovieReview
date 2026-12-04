import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
for (const [port,tag] of [["3225","before"],["3249","after"]]) {
  for (const [name,path,sel] of [["making","/films/the-truman-show/making",".productionSourceEntry a"],["truman","/films/the-truman-show",".articleHeaderLinks a.microLabel"],["lab","/labs/living-frame","a.microLabel"]]) {
    const p = await b.newPage({ viewport:{width:390,height:900}, reducedMotion:"reduce" });
    await p.goto(`http://127.0.0.1:${port}${path}`,{waitUntil:"load"}); await p.waitForTimeout(1500);
    const r = await p.evaluate((sel)=>{const el=document.querySelector(sel); if(!el) return null; const s=getComputedStyle(el);
      return {focusOffsetVar:s.getPropertyValue("--focus-offset").trim(),display:s.display,pad:s.paddingBlock,off:s.outlineOffset,minH:s.minHeight,lh:s.lineHeight,fs:s.fontSize,box:[Math.round(el.getBoundingClientRect().width),Math.round(el.getBoundingClientRect().height)]};},sel);
    console.log(tag.padEnd(7),name.padEnd(8),JSON.stringify(r));
    await p.close();
  }
}
await b.close();
