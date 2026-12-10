// Swift compilation is only evidence if the scanned package builds the test file.
//
// The proof that the native XCTest source compiles comes from CodeQL autobuild
// on `swift-codeql`, reading scripts/ios-native-ui/Package.swift. Measured on
// check 148475932647 (commit 50c9bd1) through the SARIF bridge:
//
//   NativeGestureTests.swift extracted, ast-nodes 545677,
//   unresolved-ast-nodes 0, successfully-extracted-lines 241 (+17 over 7cabb0f,
//   exactly the expectation block that was added), findings 0
//
// That result depends entirely on one line of Package.swift:
//
//   .target(name: "NativeGestureSecurityScan", path: "Tests")
//
// `path` is relative to the package root, and the XCTest file lives inside it.
// If the source moves, the directory is renamed, an `exclude:` is added, or the
// path drifts, SwiftPM still builds - an EMPTY library - and every CodeQL step
// stays green while nothing is compiled. The failure is silent in exactly the
// way this session keeps finding: a gate that reports success for work it did
// not do.
//
// So: resolve the declared path from the manifest and require the tracked XCTest
// source to be inside it. A directory that exists but holds no Swift file is the
// vacuous case and is rejected on its own.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const PACKAGE_DIR = "scripts/ios-native-ui";
const MANIFEST = join(PACKAGE_DIR, "Package.swift");
const XCTEST_SOURCE = join(PACKAGE_DIR, "Tests", "NativeGestureTests.swift");

// Read the target declaration without a Swift parser: the manifest is a fixed,
// small shape and a loose regex would happily accept a path that does not exist.
function declaration(source) {
  const match = /\.target\(\s*name:\s*"([^"]+)"\s*,\s*path:\s*"([^"]+)"/.exec(source);
  assert.ok(match, "Package.swift must declare one target with an explicit path");
  return { name: match[1], path: match[2] };
}

test("the SwiftPM target path resolves to the directory that holds the XCTest source", () => {
  const source = readFileSync(MANIFEST, "utf8");
  const { name, path } = declaration(source);
  assert.ok(name.length > 0 && path.length > 0, "the declaration must name a target and a path");

  const directory = resolve(PACKAGE_DIR, path);
  assert.ok(existsSync(directory), `the declared target path does not exist: ${path}`);

  // The whole point: the real test source must be inside the compiled path.
  const inside = relative(directory, resolve(XCTEST_SOURCE));
  assert.ok(!inside.startsWith("..") && !inside.includes("/.."),
    `the tracked XCTest source is outside the compiled path ${path}: ${inside}`);
  assert.ok(existsSync(XCTEST_SOURCE), "the tracked XCTest source must exist");

  // A path that exists but contains no Swift file compiles an empty library.
  const swiftFiles = readdirSync(directory).filter(entry => entry.endsWith(".swift"));
  assert.ok(swiftFiles.length > 0,
    `the declared path ${path} contains no Swift source, so autobuild would compile nothing`);
  assert.ok(swiftFiles.includes("NativeGestureTests.swift"),
    `the declared path must contain NativeGestureTests.swift, found: ${swiftFiles.join(", ")}`);
});

test("the package stays dependency-free, so autobuild cannot fail on resolution", () => {
  const source = readFileSync(MANIFEST, "utf8");
  // A dependency would make the security scan depend on network resolution and
  // on a third party's manifests; the comment in the file claims dependency-free
  // and this keeps that claim honest.
  assert.doesNotMatch(source, /\.package\(/, "the scan target must not declare dependencies");
  assert.doesNotMatch(source, /url:\s*"/, "no remote package references");
  assert.match(source, /platforms:\s*\[\.macOS\(/,
    "a macOS platform keeps this buildable on the CodeQL runner without an iOS SDK");
});

test("no exclude list can silently drop the tested file", () => {
  const source = readFileSync(MANIFEST, "utf8");
  // `exclude:` inside the target would remove sources while the manifest still
  // looks correct. If someone needs it, it must not name the test file.
  const exclude = /exclude:\s*\[([^\]]*)\]/.exec(source);
  if (!exclude) return; // nothing to verify
  assert.doesNotMatch(exclude[1], /NativeGestureTests\.swift/,
    "exclude must not remove the XCTest source from the compiled target");
});

test("the manifest is really a SwiftPM manifest, not an empty read", () => {
  // Guards the test itself: if the manifest moved or emptied, the assertions
  // above would fail on `match`, but a read of the wrong file could still look
  // like a manifest. Pin that it parses as one.
  assert.ok(existsSync(MANIFEST), `${MANIFEST} must exist`);
  const source = readFileSync(MANIFEST, "utf8");
  assert.match(source, /^\s*\/\/ swift-tools-version:/m, "a manifest declares its tools version");
  assert.match(source, /import PackageDescription/, "a manifest imports PackageDescription");
  assert.ok(source.trim().length > 0, "the manifest must not be empty");
});
