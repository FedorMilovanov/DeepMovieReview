import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const PORT=process.argv[2]||"3225", TAG=process.argv[3]||"before";
mkdirSync("/tmp/w28/pdf",{recursive:true});
const LABS=[["living-frame","/labs/living-frame",["Depth mesh","Segmented planes","Lite static","procedural master","Foreground, subject and environment planes","Static designed composition"]],
 ["six-lenses","/labs/six-lenses",["STORY","PEOPLE","RELATIONSHIPS","IDEAS","MORAL WORLD"]],
 ["moral-lens","/labs/moral-lens",["Open the frame","Examine the scene","Weigh the choice","Hold to inspect"]],
 ["narrative-permission","/labs/narrative-permission",["Protective deception","Emotionally absent parenting","Status through peer cruelty","Casual dishonesty","Revenge as restoration"]],
 ["relationship-observatory","/labs/relationship-observatory",["Shared dependence","Concealment","Confrontation","Costly honesty","Partial repair"]],
 ["scene-autopsy","/labs/scene-autopsy",["Blocked exit","Concealed letter","Reaction before answer","Closing distance"]]];
const OTHER=[["home","/"],["films","/films"],["truman","/films/the-truman-show"],["methodology","/methodology"],["making","/films/the-truman-show/making"]];
const br=await chromium.launch({executablePath:process.env.CHROME_BIN,args:["--no-sandbox"]});
const res={};
const run=async(name,path,needles)=>{
 const ctx=await br.newContext({viewport:{width:1280,height:900}});
 const page=await ctx.newPage();
 await page.goto(`http://127.0.0.1:${PORT}${path}`,{waitUntil:"load",timeout:40000});
 await page.waitForTimeout(1200);
 await page.emulateMedia({media:"print"}); await page.waitForTimeout(800);
 const m=await page.evaluate(()=>{
  const lum=c=>{const[r,g,b]=c.map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4);});return .2126*r+.7152*g+.0722*b;};
  const parse=s=>{const m=s.match(/rgba?\(([^)]+)\)/);if(!m)return null;const p=m[1].split(/[\s,\/]+/).filter(Boolean).map(Number);return{rgb:p.slice(0,3),a:p.length>3?p[3]:1};};
  const ratio=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
  const vis=el=>el.checkVisibility({checkVisibilityCSS:true,contentVisibilityAuto:true});
  const nodes=[...document.querySelectorAll("body *")].filter(el=>vis(el)&&[...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()));
  let low=0;const samples=[];
  for(const el of nodes){const cs=getComputedStyle(el);const fg=parse(cs.color);if(!fg||fg.a<.1)continue;
   const r=ratio(fg.rgb,[255,255,255]);if(r<3){low++;if(samples.length<4)samples.push({cls:(el.className||"").toString().slice(0,34),color:cs.color,ratio:+r.toFixed(2)});}}
  let area=0,frames=0;
  for(const el of document.querySelectorAll("body *")){
   if(!vis(el))continue;const r=el.getBoundingClientRect();
   if(r.width<80||r.height<80)continue;
   if(/^(IMG|PICTURE|SVG|CANVAS|VIDEO|SOURCE)$/.test(el.tagName))continue;
   if((el.innerText||"").trim()||el.querySelectorAll("img,picture,svg,canvas,video").length)continue;
   const cs=getComputedStyle(el);
   if(!(parseFloat(cs.borderTopWidth)>0||parseFloat(cs.borderLeftWidth)>0||cs.backgroundColor!=="rgba(0, 0, 0, 0)"))continue;
   area+=Math.round(r.width*r.height);frames++;
  }
  const text=(document.body.innerText||"").replace(/\s+/g," ");
  return {textNodes:nodes.length,lowContrast:low,samples,emptyFrames:frames,emptyArea:area,
    tokens:text.split(/\s+/).filter(Boolean).length,text};
 });
 const f=`/tmp/w28/pdf/${TAG}-${name}.pdf`;
 await page.pdf({path:f,format:"A4",printBackground:false,margin:{top:"14mm",bottom:"14mm",left:"15mm",right:"15mm"}}).catch(()=>{});
 const present=needles?needles.filter(n=>m.text.includes(n)).length:0;
 const rest={...m}; delete rest.text;
 res[name]={...rest,entriesPresent:present,entriesTotal:needles?needles.length:0};
 console.log(`${name.padEnd(24)} nodes ${String(rest.textNodes).padStart(4)} low ${rest.lowContrast} frames ${rest.emptyFrames} area ${String(rest.emptyArea).padStart(6)} tokens ${String(rest.tokens).padStart(4)} entries ${present}/${needles?needles.length:0}`);
 await ctx.close();
};
for(const [n,p,nd] of LABS) await run(n,p,nd);
for(const [n,p] of OTHER) await run(n,p,null);
writeFileSync(`/tmp/w28/census-${TAG}.json`,JSON.stringify(res,null,1));
await br.close();
