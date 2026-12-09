// Same exact #181 80c8101 or baf8318 OPEN production build served twice locally:
// open runtime origin first, closed runtime origin second. No crawler claims.
import assert from 'node:assert/strict';
const [open, closed] = process.argv.slice(2);
assert.ok(open && closed, 'provide OPEN and CLOSED local origins');
async function request(origin, path) {
  const response = await fetch(new URL(path, origin));
  assert.equal(response.status, 200, `${origin}${path}`);
  const text = await response.text();
  return { text, cache: response.headers.get('x-nextjs-cache') };
}
for (const [mode, origin] of [['OPEN', open], ['CLOSED', closed]]) {
  const making = await request(origin, '/films/the-truman-show/making');
  assert.doesNotMatch(making.text, /<meta name="robots"\s/);
  assert.equal(making.cache, 'HIT');
  const robots = await request(origin, '/robots.txt');
  const sitemap = await request(origin, '/sitemap.xml');
  const methodology = await request(origin, '/methodology');
  if (mode === 'OPEN') {
    assert.match(robots.text, /Allow: \//);
    assert.equal((sitemap.text.match(/<loc>/g) ?? []).length, 5);
    assert.match(methodology.text, /<meta name="robots" content="index, follow"/);
  } else {
    assert.match(robots.text, /Disallow: \//);
    assert.equal((sitemap.text.match(/<loc>/g) ?? []).length, 0);
    assert.match(methodology.text, /<meta name="robots" content="noindex, nofollow"/);
  }
  console.log(`${mode}: making 200 cached, no robots meta; robots and sitemap match runtime switch.`);
}
