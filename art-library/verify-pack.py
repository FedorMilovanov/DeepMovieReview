#!/usr/bin/env python3
"""Verify the immutable Art Library source ZIP against MANIFEST.json."""
from __future__ import annotations

import hashlib
import json
import sys
import zipfile
from collections import Counter
from pathlib import Path


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def verify_archive(archive: Path, manifest_path: Path) -> list[str]:
    """Return all integrity failures without collapsing duplicate ZIP members."""
    try:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    except (OSError, UnicodeError, json.JSONDecodeError) as error:
        return [f"manifest: cannot read valid JSON: {error}"]

    required = ("archiveSha256", "archiveBytes", "fileCount", "files")
    missing_fields = [field for field in required if field not in manifest]
    if missing_fields:
        return [f"manifest: missing required fields: {', '.join(missing_fields)}"]
    if not isinstance(manifest["files"], list):
        return ["manifest: 'files' must be an array"]

    failures: list[str] = []
    expected_items = manifest["files"]
    expected_by_path: dict[str, dict] = {}
    expected_paths: list[str] = []

    for index, item in enumerate(expected_items):
        if not isinstance(item, dict):
            failures.append(f"manifest entry {index}: must be an object")
            continue
        path = item.get("path")
        size = item.get("bytes")
        digest = item.get("sha256")
        if not isinstance(path, str) or not path:
            failures.append(f"manifest entry {index}: path must be a non-empty string")
            continue
        if not isinstance(size, int) or isinstance(size, bool) or size < 0:
            failures.append(f"manifest entry {path}: bytes must be a non-negative integer")
        if not isinstance(digest, str) or len(digest) != 64:
            failures.append(f"manifest entry {path}: sha256 must be a 64-character string")
        expected_paths.append(path)
        if path not in expected_by_path:
            expected_by_path[path] = item

    manifest_duplicates = sorted(
        path for path, count in Counter(expected_paths).items() if count > 1
    )
    failures.extend(f"manifest duplicate path: {path}" for path in manifest_duplicates)

    if not isinstance(manifest["fileCount"], int) or isinstance(manifest["fileCount"], bool):
        failures.append("manifest: fileCount must be an integer")
    elif manifest["fileCount"] != len(expected_items):
        failures.append(
            f"manifest fileCount: expected {manifest['fileCount']}, "
            f"but manifest contains {len(expected_items)} entries"
        )

    try:
        actual_archive_hash = sha256_file(archive)
        actual_archive_bytes = archive.stat().st_size
    except OSError as error:
        return failures + [f"archive: cannot read: {error}"]

    if actual_archive_hash != manifest["archiveSha256"]:
        failures.append(
            f"archive SHA-256: expected {manifest['archiveSha256']}, got {actual_archive_hash}"
        )
    if actual_archive_bytes != manifest["archiveBytes"]:
        failures.append(
            f"archive size: expected {manifest['archiveBytes']}, got {actual_archive_bytes}"
        )

    try:
        with zipfile.ZipFile(archive) as pack:
            file_infos = [item for item in pack.infolist() if not item.is_dir()]
            actual_paths = [item.filename for item in file_infos]
            actual_duplicates = sorted(
                path for path, count in Counter(actual_paths).items() if count > 1
            )
            failures.extend(f"archive duplicate path: {path}" for path in actual_duplicates)

            actual_path_set = set(actual_paths)
            expected_path_set = set(expected_by_path)
            failures.extend(
                f"missing: {name}" for name in sorted(expected_path_set - actual_path_set)
            )
            failures.extend(
                f"unexpected: {name}" for name in sorted(actual_path_set - expected_path_set)
            )

            if isinstance(manifest["fileCount"], int) and not isinstance(manifest["fileCount"], bool):
                if len(file_infos) != manifest["fileCount"]:
                    failures.append(
                        f"archive fileCount: expected {manifest['fileCount']}, got {len(file_infos)}"
                    )

            try:
                corrupt_member = pack.testzip()
            except (OSError, zipfile.BadZipFile, RuntimeError) as error:
                failures.append(f"archive CRC: could not complete test: {error}")
                corrupt_member = "unreadable"
            else:
                if corrupt_member is not None:
                    failures.append(f"archive CRC: corrupt member: {corrupt_member}")

            # Never read by filename when duplicate members exist: zipfile's name lookup
            # selects one occurrence and could conceal the other. Skip member hashes when
            # CRC validation has already shown that the archive payload is corrupt.
            if not actual_duplicates and corrupt_member is None:
                for info in file_infos:
                    item = expected_by_path.get(info.filename)
                    if item is None:
                        continue
                    data = pack.read(info)
                    if isinstance(item.get("bytes"), int) and len(data) != item["bytes"]:
                        failures.append(
                            f"size: {info.filename}: expected {item['bytes']}, got {len(data)}"
                        )
                    expected_digest = item.get("sha256")
                    if isinstance(expected_digest, str):
                        digest = hashlib.sha256(data).hexdigest()
                        if digest != expected_digest:
                            failures.append(
                                f"sha256: {info.filename}: expected {expected_digest}, got {digest}"
                            )
    except (OSError, zipfile.BadZipFile) as error:
        failures.append(f"archive: invalid ZIP: {error}")

    return failures


def main() -> int:
    if len(sys.argv) != 2:
        print(
            "usage: python art-library/verify-pack.py /path/to/DMR-art-pool-v1.zip",
            file=sys.stderr,
        )
        return 2

    archive = Path(sys.argv[1])
    manifest_path = Path(__file__).with_name("MANIFEST.json")
    failures = verify_archive(archive, manifest_path)
    if failures:
        print("FAIL source pack verification:")
        print("\n".join(f"- {failure}" for failure in failures))
        return 1

    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    print(
        f"PASS: archive SHA-256, CRC, file count and "
        f"{manifest['fileCount']} file entries verified"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
