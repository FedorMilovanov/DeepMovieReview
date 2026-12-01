"""Regression tests for the immutable art-pack verifier."""
from __future__ import annotations

import hashlib
import importlib.util
import json
import tempfile
import unittest
import warnings
import zipfile
from pathlib import Path


MODULE_PATH = Path(__file__).with_name("verify-pack.py")
SPEC = importlib.util.spec_from_file_location("verify_pack", MODULE_PATH)
assert SPEC is not None and SPEC.loader is not None
VERIFY_PACK = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(VERIFY_PACK)


class VerifyPackTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.archive = self.root / "fixture.zip"
        self.manifest = self.root / "MANIFEST.json"

    def tearDown(self) -> None:
        self.temp.cleanup()

    def write_fixture(self, entries: list[tuple[str, bytes]], manifest_entries=None) -> None:
        with zipfile.ZipFile(self.archive, "w", compression=zipfile.ZIP_DEFLATED) as pack:
            for name, data in entries:
                pack.writestr(name, data)

        selected = manifest_entries
        if selected is None:
            # For duplicate-name fixtures, the manifest describes the last ZIP occurrence.
            by_name = {}
            for name, data in entries:
                by_name[name] = data
            selected = [
                {
                    "path": name,
                    "bytes": len(data),
                    "sha256": hashlib.sha256(data).hexdigest(),
                }
                for name, data in by_name.items()
            ]

        archive_bytes = self.archive.read_bytes()
        manifest = {
            "archiveSha256": hashlib.sha256(archive_bytes).hexdigest(),
            "archiveBytes": len(archive_bytes),
            "fileCount": len(selected),
            "files": selected,
        }
        self.manifest.write_text(json.dumps(manifest), encoding="utf-8")

    def test_accepts_valid_archive_and_manifest(self) -> None:
        self.write_fixture([("assets/a.txt", b"alpha"), ("assets/b.txt", b"beta")])
        self.assertEqual([], VERIFY_PACK.verify_archive(self.archive, self.manifest))

    def test_rejects_duplicate_zip_member_even_when_manifest_hash_matches(self) -> None:
        self.write_fixture([("assets/a.txt", b"first"), ("assets/a.txt", b"second")])
        with warnings.catch_warnings():
            warnings.simplefilter("ignore", UserWarning)
            failures = VERIFY_PACK.verify_archive(self.archive, self.manifest)
        self.assertIn("archive duplicate path: assets/a.txt", failures)

    def test_rejects_duplicate_manifest_path(self) -> None:
        duplicate = {
            "path": "assets/a.txt",
            "bytes": 5,
            "sha256": hashlib.sha256(b"alpha").hexdigest(),
        }
        self.write_fixture(
            [("assets/a.txt", b"alpha")],
            manifest_entries=[duplicate, duplicate],
        )
        failures = VERIFY_PACK.verify_archive(self.archive, self.manifest)
        self.assertIn("manifest duplicate path: assets/a.txt", failures)
        self.assertIn("archive fileCount: expected 2, got 1", failures)

    def test_rejects_manifest_file_count_mismatch(self) -> None:
        self.write_fixture([("assets/a.txt", b"alpha")])
        manifest = json.loads(self.manifest.read_text(encoding="utf-8"))
        manifest["fileCount"] = 2
        self.manifest.write_text(json.dumps(manifest), encoding="utf-8")
        failures = VERIFY_PACK.verify_archive(self.archive, self.manifest)
        self.assertIn(
            "manifest fileCount: expected 2, but manifest contains 1 entries",
            failures,
        )
        self.assertIn("archive fileCount: expected 2, got 1", failures)

    def test_rejects_unexpected_archive_member(self) -> None:
        expected = {
            "path": "assets/a.txt",
            "bytes": 5,
            "sha256": hashlib.sha256(b"alpha").hexdigest(),
        }
        self.write_fixture(
            [("assets/a.txt", b"alpha"), ("assets/extra.txt", b"extra")],
            manifest_entries=[expected],
        )
        failures = VERIFY_PACK.verify_archive(self.archive, self.manifest)
        self.assertIn("unexpected: assets/extra.txt", failures)
        self.assertIn("archive fileCount: expected 1, got 2", failures)

    def test_rejects_corrupt_zip_member_crc(self) -> None:
        self.write_fixture([("assets/a.txt", b"alpha")])
        corrupted = self.archive.read_bytes().replace(b"alpha", b"omega", 1)
        self.archive.write_bytes(corrupted)
        manifest = json.loads(self.manifest.read_text(encoding="utf-8"))
        manifest["archiveSha256"] = hashlib.sha256(corrupted).hexdigest()
        manifest["archiveBytes"] = len(corrupted)
        self.manifest.write_text(json.dumps(manifest), encoding="utf-8")
        failures = VERIFY_PACK.verify_archive(self.archive, self.manifest)
        self.assertIn("archive CRC: corrupt member: assets/a.txt", failures)


if __name__ == "__main__":
    unittest.main()
