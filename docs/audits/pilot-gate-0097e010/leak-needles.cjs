const { chromium } = require('/tmp/bm/node_modules/playwright-core');
const files = [['/tmp/p2/pilot.html','tip 4948c0b'],['/tmp/p2/vA-named.html','A: имя главы'],['/tmp/p2/vC-final.html','final: apply-gate-fix.py']];
// words that belong to the gate's payload (the MINOR chapter) and must not be visible before it opens
const NEEDLES = ['дожд','паром','банк(?!е?[а-я]*\\.?ёрб)','камер','Kaiser'];
(async () => {
  const b = await chromium.launch({ executablePath:'/tmp/chromium', args:['--no-sandbox','--disable-dev-shm-usage'] });
  for (const [file,label] of files) {
    const rows = [];
    for (const [w,h,mob] of [[390,844,true],[1440,900,false],[320,568,true]]) {
      const p = await (await b.newContext({ viewport:{width:w,height:h}, isMobile:mob, hasTouch:mob })).newPage();
      await p.goto('file://'+file, { waitUntil:'load' });
      await p.waitForTimeout(200);
      const r = await p.evaluate((needles) => {
        // visible text only: skip the closed slot and anything display:none
        const visibleText = (() => {
          const walk = (n) => {
            if (n.nodeType === 3) return n.nodeValue;
            if (n.nodeType !== 1) return '';
            const cs = getComputedStyle(n);
            if (cs.display === 'none' || cs.visibility === 'hidden' || n.hidden) return '';
            return [...n.childNodes].map(walk).join(' ');
          };
          return walk(document.body);
        })();
        const attrText = [...document.querySelectorAll('*')].flatMap(e => ['alt','aria-label','title'].map(a=>e.getAttribute(a)||'')).join(' ');
        const out = { visible:{}, attrs:{}, button: document.getElementById('gateLink')?.textContent.trim() };
        for (const pat of needles) {
          const re = new RegExp(pat, 'gi');
          out.visible[pat] = (visibleText.match(re) || []).length;
          out.attrs[pat] = (attrText.match(re) || []).length;
        }
        return out;
      }, NEEDLES);
      rows.push({ vp: w, ...r });
      await p.close();
    }
    console.log('\n### ' + label);
    for (const r of rows) console.log(r.vp, JSON.stringify(r));
  }
  await b.close();
})();
