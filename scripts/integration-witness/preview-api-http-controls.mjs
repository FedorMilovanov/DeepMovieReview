#!/usr/bin/env node
// Synthetic mutation controls against two isolated local servers, NOT a release gate.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';

const onBase = process.env.PREVIEW_ON_BASE;
const offBase = process.env.PREVIEW_OFF_BASE;
if (!onBase || !offBase) throw new Error('Set PREVIEW_ON_BASE and PREVIEW_OFF_BASE to isolated local servers');
const route = '/api/preview-cover-reel';

// Current known fixture, not a complete inventory of every present/future draft.
async function inspect(base, mode) {
  const response = await fetch(new URL(route, base), { redirect: 'manual', signal: AbortSignal.timeout(10000) });
  assert.equal(response.status, 200, `${mode}: HTTP 200 required`);
  assert.match(response.headers.get('content-type') ?? '', /^application\/json(?:\s*;|$)/i, `${mode}: JSON required`);
  assert.match(response.headers.get('cache-control') ?? '', /(?:^|,)\s*no-store\s*(?:,|$)/i, `${mode}: no-store required`);
  const body = await response.json();
  assert.ok(body && typeof body === 'object' && !Array.isArray(body), `${mode}: object required`);
  assert.deepEqual(Object.keys(body), ['entries'], `${mode}: only entries is expected`);
  assert.ok(Array.isArray(body.entries), `${mode}: entries array required`);
  if (mode === 'off') {
    assert.deepEqual(body.entries, [], 'off: no entries permitted');
  } else {
    assert.equal(body.entries.length, 1, 'on: expected one known draft');
    const entry = body.entries[0];
    assert.ok(entry && typeof entry === 'object' && !Array.isArray(entry));
    assert.deepEqual(Object.keys(entry).sort(), ['height', 'poster', 'slug', 'statusLabel', 'title', 'video', 'width', 'year'].sort());
    assert.equal(entry.slug, 'the-fast-and-the-furious');
    assert.equal(entry.title, 'Форсаж');
    assert.equal(entry.year, 2001);
    assert.equal(entry.statusLabel, 'В разработке');
    assert.equal(typeof entry.poster, 'string');
    assert.equal(typeof entry.video, 'string');
    assert.ok(Number.isFinite(entry.width) && entry.width > 0);
    assert.ok(Number.isFinite(entry.height) && entry.height > 0);
  }
  return body;
}

const on = await inspect(onBase, 'on');
const off = await inspect(offBase, 'off');
console.log('PASS: real ON/OFF HTTP endpoint, status/schema/identity/no-store');

// Route-only HTTP stubs: controls the measurement, not the canonical code.
async function mutant(name, mode, status, headers, body) {
  const server = createServer((request, response) => {
    assert.equal(request.url, route);
    response.writeHead(status, headers);
    response.end(body);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await assert.rejects(inspect(`http://127.0.0.1:${server.address().port}`, mode), undefined, `${name}: mutant escaped`);
    console.log(`PASS: rejected ${name} synthetic HTTP mutant`);
  } finally {
    server.close();
    await once(server, 'close');
  }
}
const jsonHeaders = { 'content-type': 'application/json', 'cache-control': 'no-store' };
await mutant('OFF returns real ON payload', 'off', 200, jsonHeaders, JSON.stringify(on));
await mutant('ON returns real OFF payload', 'on', 200, jsonHeaders, JSON.stringify(off));
const wrong = structuredClone(on);
wrong.entries[0].title = 'SYNTHETIC WRONG TITLE';
await mutant('ON returns wrong title', 'on', 200, jsonHeaders, JSON.stringify(wrong));
await mutant('OFF cacheable', 'off', 200, { ...jsonHeaders, 'cache-control': 'public, max-age=600' }, JSON.stringify(off));
await mutant('OFF redirect', 'off', 302, { ...jsonHeaders, location: route }, JSON.stringify(off));
await mutant('OFF invalid JSON', 'off', 200, jsonHeaders, '{');
