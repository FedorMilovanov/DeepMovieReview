"""Resolve every named-destination link in the PDFs written by print-citations.mjs.

    python3 docs/115-AUDIT-EVIDENCE/print-citations-pdf.py [PDF_DIR]

Needs pypdf (`pip install --break-system-packages pypdf`; 7.3.0 was used).
"""
import sys
from pathlib import Path

from pypdf import PdfReader

pdf_dir = Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/print-cand")

for level in ("none", "minor", "full"):
    reader = PdfReader(pdf_dir / f"{level}.pdf")
    names = set(reader.named_destinations.keys())
    norm = {name.lstrip("/") for name in names}
    named = resolved = uri = 0
    unresolved = {}
    for page in reader.pages:
        for annot in page.get("/Annots") or []:
            obj = annot.get_object()
            if obj.get("/Subtype") != "/Link":
                continue
            dest = obj.get("/Dest")
            if dest is None and "/A" in obj:
                action = obj["/A"].get_object()
                if action.get("/S") == "/URI":
                    uri += 1
                    continue
                dest = action.get("/D")
            if isinstance(dest, str):
                named += 1
                if dest.lstrip("/") in norm:
                    resolved += 1
                else:
                    unresolved[dest] = unresolved.get(dest, 0) + 1
    print(
        f"{level}: pages {len(reader.pages)} namedDestLinks {named} resolved {resolved} "
        f"uriLinks {uri} unresolved {unresolved} dests {sorted(names)}"
    )
