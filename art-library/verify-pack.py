#!/usr/bin/env python3
"""Verify the immutable Art Library source ZIP against MANIFEST.json."""
from __future__ import annotations

import hashlib
import json
import sys
import zipfile
from pathlib import Path


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def main() -> int:
    if len(sys.argv) != 2:
        print("usage: python art-library/verify-pack.py /path/to/DMR-art-pool-v1.zip", file=sys.stderr)
        return 2

    archive = Path(sys.argv[1])
    manifest_path = Path(__file__).with_name("MANIFEST.json")
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))

    actual_archive_hash = sha256_file(archive)
    if actual_archive_hash != manifest["archiveSha256"]:
        print(f"FAIL archive SHA-256: expected {manifest['archiveSha256']}, got {actual_archive_hash}")
        return 1
    if archive.stat().st_size != manifest["archiveBytes"]:
        print(f"FAIL archive size: expected {manifest['archiveBytes']}, got {archive.stat().st_size}")
        return 1

    expected = {item["path"]: item for item in manifest["files"]}
    failures: list[str] = []
    with zipfile.ZipFile(archive) as pack:
        actual_names = {item.filename for item in pack.infolist() if not item.is_dir()}
        missing = sorted(expected.keys() - actual_names)
        unexpected = sorted(actual_names - expected.keys())
        failures.extend(f"missing: {name}" for name in missing)
        failures.extend(f"unexpected: {name}" for name in unexpected)

        for name, item in expected.items():
            if name not in actual_names:
                continue
            data = pack.read(name)
            if len(data) != item["bytes"]:
                failures.append(f"size: {name}: expected {item['bytes']}, got {len(data)}")
            digest = hashlib.sha256(data).hexdigest()
            if digest != item["sha256"]:
                failures.append(f"sha256: {name}: expected {item['sha256']}, got {digest}")

    if failures:
        print("FAIL source pack verification:")
        print("\n".join(f"- {failure}" for failure in failures))
        return 1

    print(f"PASS: archive SHA-256 and {len(expected)} file entries verified")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
