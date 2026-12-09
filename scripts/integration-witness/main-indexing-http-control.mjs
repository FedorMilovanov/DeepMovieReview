// Compare two local servers of the SAME main c54249a build, made OPEN.
// Usage: node main-indexing-http-control.mjs http://127.0.0.1:3131 http://127.0.0.1:3132
// First runtime OPEN, second CLOSED; DMR_SITE_URL and preview=false match the build.
import assert from 'node:assert/strict';
const [open, closed] = process.argv.slice(2);
assert.ok(open && closed, 'provide OPEN and CLOSED local server origins');
async function sample(origin) {
  const data = {};
  for (const path of ['/', '/films', '/methodology', '/robots.txt', '/sitemap.xml']) {
    const response = await fetch(new URL(path, origin));
    assert.equal(response.status, 200, `${origin}${path}`);
    const text = await response.text();
    data[path] = path === '/robots.txt' ? text : path === '/sitemap.xml'
      ? (text.match(/<loc>/g) ?? []).length
      : [...text.matchAll(/<meta name="robots" content="([^"]+)"/g)].map(m => m[1]);
  }
  return data;
}
const a = await sample(open), b = await sample(closed);
assert.deepEqual(a['/'], ['index, follow']);
assert.deepEqual(b['/'], ['index, follow']);
assert.deepEqual(a['/films'], ['index, follow']);
assert.deepEqual(b['/films'], ['noindex, nofollow']);
assert.deepEqual(a['/methodology'], ['index, follow']);
assert.deepEqual(b['/methodology'], ['index, follow']);
assert.match(a['/robots.txt'], /Allow: \//);
assert.match(b['/robots.txt'], /Allow: \//);
assert.equal(a['/sitemap.xml'], 5);
assert.equal(b['/sitemap.xml'], 5);
console.log(JSON.stringify({ open: a, closed: b }, null, 2));
