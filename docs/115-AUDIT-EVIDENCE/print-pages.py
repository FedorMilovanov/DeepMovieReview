"""Per-page text census of printed PDFs: where the provenance digest lands and
whether the appendix headings reach paper.

    python3 docs/115-AUDIT-EVIDENCE/print-pages.py <pdf> [<pdf> ...]

Needs pypdf (`pip install --break-system-packages pypdf`; 7.3.0 was used).
"""
import re
import sys
from pathlib import Path

from pypdf import PdfReader

DIGEST_HEAD = "E8543F61"
DIGEST_TAIL = "B3B575"
HEADINGS = {
    "appendix title": "Приложение:сцены,источникиианалитическоедосье",
    "dossier title": "ШоуТрумана:аналитическоедосье",
    "how to read": "Какчитатьразбор",
    "scenes and timecodes": "Сцены,таймкодыиопоры",
    "path from claim to source": "Путьоттезисакисточнику",
    "one choice, different conditions": "Одинвыбор—разныеусловия",
    "scene ids": "scene-truman-sc-",
    "evidence ids": "evidence-truman-ev-",
}

for name in sys.argv[1:]:
    reader = PdfReader(name)
    # Headings are uppercased on paper, so compare case-insensitively.
    flat = [re.sub(r"\s+", "", page.extract_text() or "").lower() for page in reader.pages]
    digest = [index + 1 for index, text in enumerate(flat) if DIGEST_HEAD.lower() in text or DIGEST_TAIL.lower() in text]
    found = {label: [index + 1 for index, text in enumerate(flat) if probe.lower() in text] for label, probe in HEADINGS.items()}
    print(f"{Path(name).parent.name}/{Path(name).name}: pages {len(flat)}; digest on {digest or 'no page'}")
    for label, pages in found.items():
        print(f"    {label}: {len(pages)} page(s) {pages[:8]}")
