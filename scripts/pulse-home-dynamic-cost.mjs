const base=process.env.BASE_URL, label=process.env.LABEL, path=process.env.ROUTE||'/';
const t=async()=>{const s=performance.now();const r=await fetch(base+path,{headers:{'accept-encoding':'identity'}});const b=await r.arrayBuffer();return {ttfb:performance.now()-s,status:r.status,bytes:b.byteLength,cache:r.headers.get('x-nextjs-cache')||r.headers.get('cache-control')};};
const med=a=>{const s=[...a].sort((x,y)=>x-y);return s[Math.floor(s.length/2)]};const p=(a,q)=>{const s=[...a].sort((x,y)=>x-y);return s[Math.min(s.length-1,Math.floor(s.length*q))]};
const cold=await t();
const warm=[];for(let i=0;i<50;i++)warm.push((await t()).ttfb);
const conc=+process.env.CONC||20,dur=10000;let n=0,errs=0;const lat=[];const end=Date.now()+dur;
await Promise.all(Array.from({length:conc},async()=>{while(Date.now()<end){try{const r=await t();if(r.status!==200)errs++;lat.push(r.ttfb);n++}catch{errs++}}}));
const out={label,cold_ms:+cold.ttfb.toFixed(1),status:cold.status,bytes:cold.bytes,cache:cold.cache,warm_seq_median_ms:+med(warm).toFixed(2),warm_seq_p95_ms:+p(warm,.95).toFixed(2),load:{conc,seconds:dur/1000,requests:n,rps:+(n/(dur/1000)).toFixed(1),errors:errs,p50_ms:+med(lat).toFixed(1),p95_ms:+p(lat,.95).toFixed(1),p99_ms:+p(lat,.99).toFixed(1)}};
console.log(JSON.stringify(out));
