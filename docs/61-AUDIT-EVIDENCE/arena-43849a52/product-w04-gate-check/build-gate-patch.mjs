import fs from 'node:fs';
const dir = '/home/user/DeepMovieReview/docs/61-AUDIT-EVIDENCE/arena-43849a52/product-w04-gate-check';
const src = fs.readFileSync(dir + '/pilot-ea84051-orig.html', 'utf8');

const needleA = 'Открыть главу «Мир обращается к одному человеку»';
const replA = 'Открыть главу «Дождь, который выбирает одного»';
const needleB = '  B64=""; history.replaceState(null,"","#open");\n });';
const replB = '  B64=""; history.replaceState(null,"","#open");\n });\n'
 + ' // The gate promises the reader\'s place is kept; nothing read #open back.\n'
 + ' function openFromHash(){\n'
 + '  if(location.hash!=="#open"||!slot||!B64)return;\n'
 + '  var bin=atob(B64),by=new Uint8Array(bin.length);\n'
 + '  for(var i=0;i<bin.length;i++)by[i]=bin.charCodeAt(i);\n'
 + '  slot.innerHTML=new TextDecoder("utf-8").decode(by);\n'
 + '  slot.hidden=false; B64="";\n'
 + '  var g=link.closest(".gate"); if(g)g.style.display="none";\n'
 + ' }\n'
 + ' openFromHash();\n'
 + ' window.addEventListener("hashchange",openFromHash);';

const count = (s, n) => s.split(n).length - 1;
console.log('anchorA count', count(src, needleA), 'anchorB count', count(src, needleB));
if (count(src, needleA) !== 1 || count(src, needleB) !== 1) { console.error('ANCHOR_FAIL'); process.exit(1); }

// P = NEXUS patch verbatim (fix a + fix b)
const patched = src.replace(needleA, replA).replace(needleB, replB);
fs.writeFileSync(dir + '/pilot-nexus-patched.html', patched);

// C = fix b + neutral meaningful button (no spoiler word)
const variantC = src.replace(needleA, 'Открыть следующую главу').replace(needleB, replB);
fs.writeFileSync(dir + '/pilot-variantC-neutral.html', variantC);
console.log('WROTE patched', patched.length, 'variantC', variantC.length);
