import test from "node:test";
import assert from "node:assert/strict";
import type { FilmPackage } from "../src/lib/film-package";
import { validateFilmPackage } from "../src/lib/film-package-integrity";
import { validateVisualAssetManifest } from "../src/lib/visual-assets";
import { fixtureHeroAsset } from "../src/data/visual-assets";

const base = "https://local.example.test";
const escapedAuthorities = ["/\t/elsewhere.example.test/a", "/\n/elsewhere.example.test/a", "/\r/elsewhere.example.test/a"];

function sourceFixture(href: string): FilmPackage {
  return {
    schemaVersion: 1,
    film: { slug: "url-policy-fixture", title: "Fixture", year: 2026, director: "Fixture", runtime: "—", genre: ["Drama"], premise: "Fixture", thesisQuestion: "Fixture?", status: "fixture" },
    modules: [{
      id: "url-sources", kind: "sources-method", heading: "Sources", spoilerLevel: "NONE",
      methodologyVersion: "fixture", editorialRevision: "fixture", analyzedEdition: "fixture",
      sources: [{ id: "url-source", label: "Fixture source", kind: "reference", href }],
    }],
  };
}

test("WHATWG normalization changes disguised app-root paths into external authorities", () => {
  for (const href of escapedAuthorities) {
    assert.equal(href.startsWith("/"), true);
    assert.equal(href.startsWith("//"), false);
    assert.equal(new URL(href, base).origin, "https://elsewhere.example.test");
  }
});

test("source gate rejects browser-normalized authority escapes and raw control characters", () => {
  const invalid = [...escapedAuthorities, "/\u0000asset.jpg", "/asset\u007f.jpg", "https://example.test/\tpath", " https://example.test/path "];
  const accepted = invalid.filter((href) => !validateFilmPackage(sourceFixture(href)).some((error) => error.includes("url-source: source href")));
  assert.deepEqual(accepted, [], "all invalid hrefs need a source-specific error");
});

test("source gate keeps supported local, encoded, Unicode and http(s) URLs", () => {
  for (const href of ["/methodology", "/a%20b?q=1#section", "/кино", "https://example.test/path?q=1#section", "http://example.test/path"]) {
    assert.deepEqual(validateFilmPackage(sourceFixture(href)), [], href);
  }
});

test("asset variants, depth maps and masks reject normalized external authorities", () => {
  const accepted: string[] = [];
  for (const src of escapedAuthorities) {
    for (const layer of ["variant", "depth", "mask"] as const) {
      const manifest = structuredClone(fixtureHeroAsset);
      if (layer === "variant") manifest.variants[0]!.src = src;
      else if (layer === "depth") manifest.depthMap!.src = src;
      else manifest.masks![0]!.src = src;
      if (!validateVisualAssetManifest(manifest).some((error) => error.includes("app-root"))) accepted.push(`${layer}: ${JSON.stringify(src)}`);
    }
  }
  assert.deepEqual(accepted, []);
});

test("asset layers retain local encoded paths without interpreting their escapes twice", () => {
  const manifest = structuredClone(fixtureHeroAsset);
  manifest.variants[0]!.src = "/art/a%20b.avif";
  manifest.depthMap!.src = "/art/%2Fdepth.webp";
  manifest.masks![0]!.src = "/art/маска.webp";
  assert.deepEqual(validateVisualAssetManifest(manifest), []);
});

import { isAbsoluteHttpUrl, isAppRootPath, isSafeSourceHref } from "../src/lib/url-policy";
import { validateProductionDossier } from "../src/lib/production-dossier";
import { theTrumanShowProductionDossier } from "../src/data/films/the-truman-show-production";

test("shared URL policy rejects every raw ASCII control and whitespace without repair", () => {
  for (const code of [...Array.from({ length: 33 }, (_, index) => index), 127]) {
    const character = String.fromCodePoint(code);
    assert.equal(isAppRootPath(`/art/${character}image.webp`), false, `path code ${code}`);
    assert.equal(isAbsoluteHttpUrl(`https://example.test/${character}path`), false, `absolute code ${code}`);
  }
  for (const value of ["//example.test/a", "/\\example.test/a", "javascript:alert(1)", "https://user:pass@example.test/a"]) {
    assert.equal(isSafeSourceHref(value), false, value);
  }
  assert.equal(isAbsoluteHttpUrl("http://example.test/a", true), false);
  assert.equal(isAbsoluteHttpUrl("HTTPS://example.test/a", true), true);
});

test("URL policy does not double-decode percent-encoded paths", () => {
  for (const value of ["/art/%0Aimage.webp", "/%2F/elsewhere.example.test/image.webp", "/art/a%20b.webp", "/art/%5Cimage.webp"]) {
    assert.equal(isAppRootPath(value), true, value);
    assert.equal(new URL(value, base).origin, base);
  }
});

test("production sources use the same literal URL policy and retain HTTPS-only provenance", () => {
  for (const url of ["https://example.test/\u0000path", "https://example.test/\u007fpath", "http://example.test/path", "https://example.test/\npath"]) {
    const dossier = structuredClone(theTrumanShowProductionDossier);
    dossier.sources[0]!.url = url;
    assert.ok(validateProductionDossier(dossier).some((error) => error.includes("absolute https URL")), JSON.stringify(url));
  }
  const dossier = structuredClone(theTrumanShowProductionDossier);
  dossier.sources[0]!.url = "https://example.test/источник%20данных";
  assert.deepEqual(validateProductionDossier(dossier), []);
});
