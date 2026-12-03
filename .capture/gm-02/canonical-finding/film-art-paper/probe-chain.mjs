import { chromium } from "playwright-core";
const br=await chromium.launch({executablePath:process.env.CHROME_BIN,args:["--no-sandbox"]});
const page=await br.newPage();
await page.goto(`http://127.0.0.1:${process.argv[2]||"3225"}/films/the-truman-show`,{waitUntil:"load"});
await page.waitForTimeout(1200);
console.log(await page.evaluate(()=>{
 const el=document.querySelector(".filmEntryPlate"); const chain=[];
 for(let n=el;n&&n!==document.documentElement;n=n.parentElement)
   chain.push(n.tagName+"."+(n.className||"").toString().split(" ").slice(0,2).join("."));
 const img=el.querySelector("img");
 return {chain, imgStyle:img.getAttribute("style"), imgSrc:img.currentSrc.slice(-60),
   natural:[img.naturalWidth,img.naturalHeight],
   plates:document.querySelectorAll(".filmEntryPlate").length};
}));
await br.close();
