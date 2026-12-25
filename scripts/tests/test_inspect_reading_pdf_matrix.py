"""Regression tests for inspect-reading-pdf.py matrix identity.

The real main() loop runs over a synthetic 17-entry manifest. Only the PDF layer
(text extraction, rasterization, ink measurement) is replaced, because the
inspector's defect is in trusting the manifest's own level/JavaScript labels,
not in PDF parsing. Run: python -m unittest discover -s scripts/tests -v
"""
import importlib.util
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

MODULE_PATH = Path(__file__).resolve().parents[1] / "inspect-reading-pdf.py"
_spec = importlib.util.spec_from_file_location("inspect_reading_pdf", MODULE_PATH)
inspector = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(inspector)

REQUIRED = [
    "Фильм насыщен сценами страха и психологического давления",
    "Античность, гностицизм и платоновская пещера",
    "Исходный файл в этой проверке недоступен, а выборочные кадры и субтитры не заменяют просмотр со звуком",
]
QUALIFICATIONS = [
    "Первая оговорка о доступе к материалу",
    "Вторая оговорка о субтитрах",
    "Третья оговорка о проверке выборки",
]
VERDICT = "Итоговый вердикт проверки текста"
SECTIONS = [{"id": f"s{i}", "title": f"Раздел номер {i} о структуре фильма"} for i in range(10)]


def page_text(level):
    lines = ["Заголовок статьи о фильме"] + [s["title"] for s in SECTIONS] + [
        "Поддержка: пример вывода для проверки текста",
        "Решение: пример решения для проверки",
        "Ячейка таблицы первая",
        "Ячейка таблицы вторая",
    ]
    if level == "FULL":
        lines += REQUIRED + QUALIFICATIONS + [VERDICT, "Редакционная записка",
                                              "Это достаточно длинное тело редакционной записки для проверки положения заголовка."]
    return "\n".join(lines)


def expected_matrix():
    """Test-owned oracle: the 17 (file -> level, javascript) pairs, written independently of the module."""
    expected = {}
    for theme in ("dark", "light"):
        for background in ("backgrounds", "no-backgrounds"):
            for state in ("open", "closed"):
                expected[f"{theme}-{background}-{state}.pdf"] = ("FULL", True)
    for level in ("NONE", "MINOR", "MAJOR", "ENDING", "FULL"):
        for javascript in (True, False):
            if level == "FULL" and javascript:
                continue
            expected[f"level-{level.lower()}-{'js' if javascript else 'nojs'}.pdf"] = (level, javascript)
    return expected


def make_entry(name, level, javascript):
    full = level == "FULL"
    return {
        "file": name,
        "level": level,
        "javascript": javascript,
        "sections": SECTIONS,
        "supportItems": ["Поддержка: пример вывода для проверки текста"],
        "decisionItems": ["Решение: пример решения для проверки"],
        "tableCells": ["Ячейка таблицы первая", "Ячейка таблицы вторая"],
        "skipLink": None,
        "qualifications": QUALIFICATIONS if full else [],
        "verdict": VERDICT if full else None,
    }


class MatrixFixture:
    """Builds a directory with pdf-manifest.json and 17 placeholder PDFs."""

    def __init__(self, directory):
        self.directory = Path(directory)
        self.entries = [make_entry(name, level, js) for name, (level, js) in expected_matrix().items()]
        # Content the PDF really contains, keyed by file name. Defaults to the manifest level.
        self.content = {entry["file"]: entry["level"] for entry in self.entries}

    def write(self):
        manifest = {
            "browser": "chromium",
            "files": self.entries,
            "fullSections": SECTIONS,
        }
        (self.directory / "pdf-manifest.json").write_text(json.dumps(manifest, ensure_ascii=False), encoding="utf-8")
        for entry in self.entries:
            (self.directory / entry["file"]).write_bytes(b"%PDF-placeholder")

    def pages_for(self, path):
        return [page_text(self.content[Path(path).name])]

    def render(self, path, page_number, output):
        output.write_bytes(f"png:{Path(path).name}:{page_number}".encode())
        return inspector.sha(output.read_bytes())

    def run(self):
        self.write()
        with mock.patch.object(inspector, "pages_for", side_effect=self.pages_for), \
                mock.patch.object(inspector, "render", side_effect=self.render), \
                mock.patch.object(inspector, "ink_fraction", return_value=0.5), \
                mock.patch.object(sys, "argv", ["inspect-reading-pdf.py", str(self.directory)]), \
                mock.patch("builtins.print"):
            code = inspector.main()
        report = json.loads((self.directory / "pdf-inspection.json").read_text(encoding="utf-8"))
        return code, [error["error"] for error in report["errors"]]

    def entry(self, name):
        return next(entry for entry in self.entries if entry["file"] == name)


class InspectReadingPdfMatrixTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self._tmp.cleanup)
        self.directory = Path(self._tmp.name)

    def fixture(self):
        return MatrixFixture(self.directory)

    def test_expected_matrix_has_17_independent_entries(self):
        expected = expected_matrix()
        self.assertEqual(len(expected), 17)
        self.assertEqual(sum(1 for level, _ in expected.values() if level == "FULL" and _ is True), 8)
        self.assertEqual(expected["level-full-nojs.pdf"], ("FULL", False))
        self.assertEqual(expected["level-none-nojs.pdf"], ("NONE", False))
        self.assertNotIn("level-full-js.pdf", expected)

    def test_correct_matrix_passes(self):
        code, errors = self.fixture().run()
        self.assertEqual(code, 0, errors)
        self.assertEqual(errors, [])

    def test_mislabelled_level_for_full_nojs_file_is_rejected(self):
        # Defect reproduction: the file is named FULL/no-JS but its manifest says NONE/JS
        # and its content is NONE. The old inspector trusted the manifest and passed.
        fx = self.fixture()
        fx.entry("level-full-nojs.pdf").update({"level": "NONE", "javascript": True})
        fx.content["level-full-nojs.pdf"] = "NONE"
        code, errors = fx.run()
        self.assertEqual(code, 1)
        self.assertTrue(any("level-full-nojs.pdf" in e and "expected level='FULL'" in e for e in errors), errors)

    def test_wrong_javascript_flag_is_rejected(self):
        fx = self.fixture()
        fx.entry("level-none-js.pdf")["javascript"] = False
        code, errors = fx.run()
        self.assertEqual(code, 1)
        self.assertTrue(any("level-none-js.pdf" in e and "javascript=False" in e for e in errors), errors)

    def test_renamed_matrix_file_is_rejected(self):
        fx = self.fixture()
        fx.entry("level-minor-nojs.pdf")["file"] = "level-minor-nojs-copy.pdf"
        fx.content["level-minor-nojs-copy.pdf"] = "MINOR"
        code, errors = fx.run()
        self.assertEqual(code, 1)
        self.assertTrue(any("missing matrix files" in e and "level-minor-nojs.pdf" in e for e in errors), errors)
        self.assertTrue(any("unexpected matrix files" in e and "level-minor-nojs-copy.pdf" in e for e in errors), errors)

    def test_duplicate_matrix_entry_is_rejected(self):
        fx = self.fixture()
        fx.entry("dark-no-backgrounds-open.pdf")["file"] = "dark-no-backgrounds-closed.pdf"
        code, errors = fx.run()
        self.assertEqual(code, 1)
        self.assertTrue(any("duplicate matrix entries" in e and "dark-no-backgrounds-closed.pdf" in e for e in errors), errors)


if __name__ == "__main__":
    unittest.main()
