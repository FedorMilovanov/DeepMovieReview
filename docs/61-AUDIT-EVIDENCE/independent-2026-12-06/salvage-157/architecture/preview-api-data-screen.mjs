// Run after compiling an exact canonical archive with tsconfig.tests.json.
// Real GET / NextResponse / registry; no HTTP server or browser claim.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const root = resolve(process.argv[2]);
process.chdir(root); // Canonical alias hook intentionally resolves from cwd.
const load = createRequire(resolve(root, 'package.json'));
load(resolve(root, 'scripts/test-path-alias.cjs'));
const { GET } = load(resolve(root, '.test-build/src/app/api/preview-cover-reel/route.js'));
const { getCoverReel } = load(resolve(root, '.test-build/src/data/cover-reel.js'));
const { getFilmPackageBySlug } = load(resolve(root, '.test-build/src/data/film-registry.js'));
const original = { node: process.env.NODE_ENV, flag: process.env.DMR_PREVIEW_CONTENT_ENABLED };
const results = [];
(async () => {
  try {
    process.env.NODE_ENV = 'production';
    // Changes occur within one process: tests request-time reads, not restarts.
    for (const flag of [undefined, 'false', 'TRUE', '1', '', 'true', 'false', 'true']) {
      if (flag === undefined) delete process.env.DMR_PREVIEW_CONTENT_ENABLED;
      else process.env.DMR_PREVIEW_CONTENT_ENABLED = flag;
      const response = await GET();
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('cache-control'), 'no-store');
      assert.match(response.headers.get('content-type'), /^application\/json/);
      const body = await response.json();
      assert.deepEqual(Object.keys(body), ['entries']);
      assert.ok(Array.isArray(body.entries));
      if (flag !== 'true') assert.deepEqual(body.entries, []);
      else {
        assert.deepEqual(body.entries.map(row => row.slug), ['the-fast-and-the-furious']);
        for (const row of body.entries) {
          const registered = getFilmPackageBySlug(row.slug);
          assert.ok(registered);
          assert.equal(registered.film.status, 'draft');
          assert.equal(row.title, registered.film.title, 'API title must match authoritative registry');
          assert.equal(row.year, registered.film.year);
          assert.equal(row.statusLabel, 'В разработке');
          assert.equal(row.href, undefined);
          assert.equal(row.teaser, undefined);
          assert.deepEqual(Object.keys(row).sort(), ['slug', 'title', 'year', 'statusLabel', 'poster', 'video', 'width', 'height'].sort());
          assert.ok(row.width > 0 && row.height > 0);
        }
      }
      for (const row of getCoverReel()) {
        const registered = getFilmPackageBySlug(row.slug);
        assert.equal(registered.film.status, 'published');
        assert.equal(row.title, registered.film.title);
        assert.equal(row.year, registered.film.year);
        assert.equal(row.href, `/films/${row.slug}`);
      }
      results.push({ flag: flag ?? '(unset)', entries: body.entries.length, identityAndHeaders: 'PASS' });
    }
    console.log(JSON.stringify({ candidate: process.argv[3], results,
      limits: 'Exact compiled handler and registry in-process; existing installed dependencies, no fresh install, HTTP/cache transport/build/browser/hosted acceptance not claimed.' }, null, 2));
  } finally {
    for (const [key, value] of [['NODE_ENV', original.node], ['DMR_PREVIEW_CONTENT_ENABLED', original.flag]]) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
