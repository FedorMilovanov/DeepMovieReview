#!/usr/bin/env python3
"""Synthetic real-PDF tests of the exact CLI, not browser/product acceptance.

Run: python pdf-inspector-b477-owner-recheck.py BASE.py OWNER.py OUT.json
JSON label prototype means the exact owner inspector, not our old prototype.
Requires PyMuPDF 1.26.7 and DejaVuSans.ttf. All working PDFs live in a tempdir.
"""
import copy
import hashlib
import json
import subprocess
import sys
import tempfile
import unicodedata
from pathlib import Path
import fitz

FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
MARKERS = [
    'Фильм насыщен сценами страха и психологического давления',
    'Античность, гностицизм и платоновская пещера',
    'Исходный файл в этой проверке недоступен, а выборочные кадры и субтитры не заменяют просмотр со звуком',
]
LEVELS = ['NONE', 'MINOR', 'MAJOR', 'ENDING', 'FULL']
COMMON = [{'id': f'common-{i}', 'title': f'Common section heading number {i}'} for i in range(10)]
FULL = {'id': 'full-only', 'title': 'Unique FULL section heading for the independent fixture'}


def scenarios():
    # This explicit list is deliberately independent of the script under test.
    matrix = [
        'dark-no-backgrounds-closed.pdf', 'dark-no-backgrounds-open.pdf',
        'dark-backgrounds-closed.pdf', 'dark-backgrounds-open.pdf',
        'light-no-backgrounds-closed.pdf', 'light-no-backgrounds-open.pdf',
        'light-backgrounds-closed.pdf', 'light-backgrounds-open.pdf',
    ]
    out = {}
    for name in matrix:
        out[name] = ('FULL', True, 'light' if name.startswith('light') else 'dark',
                     '-no-backgrounds-' not in name, '-open.pdf' in name)
    for level in LEVELS:
        for js in (True, False):
            if level == 'FULL' and js:
                continue
            out[f'level-{level.lower()}-{ "js" if js else "nojs"}.pdf'] = (level, js, 'dark', False, False)
    assert len(out) == 17
    return out

EXPECTED = scenarios()


def entry(name, dims):
    level, js, theme, background, opened = dims
    return dict(file=name, level=level, javascript=js, theme=theme, background=background,
                opened=opened, disclosureStates=[], sections=COMMON + ([FULL] if level == 'FULL' else []),
                supportItems=['Synthetic support item present'], decisionItems=['Synthetic decision item present'],
                tableCells=['Synthetic table cell present'], qualifications=MARKERS if level == 'FULL' else [],
                verdict='Synthetic verdict present' if level == 'FULL' else None, skipLink='Skip to main synthetic content')


def pdf(path, level, changed=False):
    doc = fitz.open()
    page = doc.new_page(width=595, height=842)
    page.insert_font(fontname='testfont', fontfile=FONT)
    lines = [s['title'] for s in COMMON] + ['Synthetic support item present', 'Synthetic decision item present', 'Synthetic table cell present']
    # Matrix/full-nojs have identical expected text; non-FULL marker helps the
    # independent oracle distinguish synthetic scenarios, not real JS state.
    lines += [f'Synthetic level witness {level}']
    if level == 'FULL':
        lines += [FULL['title'], *MARKERS, 'Synthetic verdict present', 'Редакционная записка',
                  'This editorial note has sufficient body text to remain on the same page as its heading.']
    if changed:
        lines.append('This extra sentence intentionally changes the normalized matrix text.')
    y = 35
    for line in lines:
        # textbox wraps the long Russian marker while retaining text order
        rect = fitz.Rect(32, y, 560, y + 35)
        assert page.insert_textbox(rect, line, fontsize=10, fontname='testfont') >= 0
        y += 37
    doc.save(path, deflate=True)
    doc.close()


def fixture(root):
    root.mkdir()
    for name, dims in EXPECTED.items():
        pdf(root / name, dims[0])
    m = dict(browser='chromium', files=[entry(n, d) for n, d in EXPECTED.items()], fullSections=COMMON + [FULL])
    return m


def byname(m, name):
    return next(x for x in m['files'] if x['file'] == name)


def oracle(root, m, matrix_must_equal=True):
    problems = []
    entries = m['files']
    names = [e['file'] for e in entries]
    if len(names) != 17 or len(set(names)) != 17 or set(names) != set(EXPECTED):
        problems.append('inventory')
    for e in entries:
        name = e['file']
        if name not in EXPECTED:
            continue
        level, js, theme, bg, opened = EXPECTED[name]
        if (e['level'], e['javascript'], e['theme'], e['background'], e['opened']) != (level, js, theme, bg, opened) or type(e['javascript']) is not bool:
            problems.append('metadata:' + name)
        with fitz.open(root / name) as doc:
            text = ' '.join(p.get_text() for p in doc)
        if f'Synthetic level witness {level}' not in text:
            problems.append('level-witness:' + name)
        normalize = lambda value: ''.join(c for c in unicodedata.normalize('NFKC', value).casefold() if c.isalnum())
        normalized = normalize(text)
        present = [normalize(t) in normalized for t in MARKERS]
        if (level == 'FULL' and not all(present)) or (level != 'FULL' and any(present)):
            problems.append('FULL-marker:' + name)
    matrix_text = []
    for name in EXPECTED:
        if not name.startswith('level-'):
            with fitz.open(root / name) as doc:
                matrix_text.append(' '.join(p.get_text() for p in doc))
    if matrix_must_equal and len(set(matrix_text)) != 1:
        problems.append('matrix-text')
    return sorted(set(problems))


def mutate(case, root, m):
    f = lambda name: byname(m, name)
    if case == 'positive': return
    if case == 'duplicate-none-missing-full-nojs':
        m['files'][-1] = copy.deepcopy(f('level-none-js.pdf'))
    elif case == 'duplicate-minor-js-missing-nojs':
        m['files'][names_index(m, 'level-minor-nojs.pdf')] = copy.deepcopy(f('level-minor-js.pdf'))
    elif case == 'all-nine-declared-none-js-and-none-pdfs':
        for e in m['files']:
            if e['file'].startswith('level-'):
                name = e['file']
                e.update(entry(name, ('NONE', True, 'dark', False, False)))
                pdf(root / name, 'NONE')
    elif case == 'full-nojs-declared-none-and-none-pdf':
        e = f('level-full-nojs.pdf'); replacement = entry(e['file'], ('NONE', False, 'dark', False, False)); e.update(replacement)
        pdf(root / e['file'], 'NONE')
    elif case == 'full-nojs-declared-none-full-pdf':
        f('level-full-nojs.pdf').update(entry('level-full-nojs.pdf', ('NONE', False, 'dark', False, False)))
    elif case == 'swap-full-nojs-none-js-records-and-pdfs':
        a, b = f('level-full-nojs.pdf'), f('level-none-js.pdf')
        da, db = copy.deepcopy(a), copy.deepcopy(b)
        a.update(db); b.update(da); a['file'], b['file'] = da['file'], db['file']
        pdf(root / da['file'], 'NONE'); pdf(root / db['file'], 'FULL')
    elif case == 'swap-js-nojs-metadata':
        f('level-minor-js.pdf')['javascript'] = False; f('level-minor-nojs.pdf')['javascript'] = True
    elif case == 'matrix-full-declared-none':
        name = 'light-backgrounds-open.pdf'; f(name).update(entry(name, ('NONE', True, 'light', True, True))); pdf(root / name, 'NONE')
    elif case == 'js-integer-not-boolean': f('level-minor-js.pdf')['javascript'] = 1
    elif case == 'level-wrong-theme': f('level-minor-js.pdf')['theme'] = 'light'
    elif case == 'level-wrong-background': f('level-minor-js.pdf')['background'] = True
    elif case == 'level-wrong-opened': f('level-minor-js.pdf')['opened'] = True
    elif case == 'matrix-wrong-theme': f('light-backgrounds-open.pdf')['theme'] = 'dark'
    elif case == 'matrix-wrong-background': f('light-backgrounds-open.pdf')['background'] = False
    elif case == 'matrix-wrong-opened': f('light-backgrounds-open.pdf')['opened'] = False
    elif case == 'unknown-name-instead-of-full-nojs':
        name = 'level-full-nojs.pdf'; unknown = 'unknown.pdf'; (root / unknown).write_bytes((root / name).read_bytes()); f(name)['file'] = unknown
    elif case == 'missing-file-entry': m['files'].pop()
    elif case == 'full-pdf-replaced-with-none-only': pdf(root / 'level-full-nojs.pdf', 'NONE')
    elif case == 'none-pdf-replaced-with-full-only': pdf(root / 'level-none-js.pdf', 'FULL')
    elif case == 'one-matrix-text-differs': pdf(root / 'light-backgrounds-open.pdf', 'FULL', changed=True)
    elif case == 'none-minor-pdfs-swapped-only':
        pdf(root / 'level-none-js.pdf', 'MINOR'); pdf(root / 'level-minor-js.pdf', 'NONE')
    else: raise ValueError(case)


def names_index(m, name): return next(i for i, e in enumerate(m['files']) if e['file'] == name)


def run(script, case, prune):
    with tempfile.TemporaryDirectory(prefix='sextant-pdf-') as temp:
        root = Path(temp) / 'fixture'; m = fixture(root); mutate(case, root, m)
        problems = oracle(root, m)
        (root / 'pdf-manifest.json').write_text(json.dumps(m, ensure_ascii=False), encoding='utf8')
        cmd = [sys.executable, script, str(root)] + (['--prune'] if prune else [])
        p = subprocess.run(cmd, capture_output=True, text=True, timeout=90)
        out = root / 'pdf-inspection.json'
        report = json.loads(out.read_text()) if out.exists() else None
        return dict(exit=p.returncode, oracleProblems=problems, reportErrors=report['errors'] if report else None,
                    matrixTextHashes=report['matrixTextHashes'] if report else None,
                    pdfsRemaining=sorted(p.name for p in root.glob('*.pdf')) if prune else None,
                    stderrTail=p.stderr[-1200:])


def main():
    base, patched, output = sys.argv[1:]
    cases = ['positive', 'duplicate-none-missing-full-nojs', 'duplicate-minor-js-missing-nojs',
             'all-nine-declared-none-js-and-none-pdfs', 'full-nojs-declared-none-and-none-pdf', 'full-nojs-declared-none-full-pdf',
             'swap-full-nojs-none-js-records-and-pdfs', 'swap-js-nojs-metadata',
             'matrix-full-declared-none', 'js-integer-not-boolean', 'level-wrong-theme', 'level-wrong-background', 'level-wrong-opened', 'matrix-wrong-theme', 'matrix-wrong-background', 'matrix-wrong-opened',
             'unknown-name-instead-of-full-nojs', 'missing-file-entry', 'full-pdf-replaced-with-none-only',
             'none-pdf-replaced-with-full-only', 'one-matrix-text-differs', 'none-minor-pdfs-swapped-only']
    results = []
    for case in cases:
        for label, script in [('exact', base), ('prototype', patched)]:
            result = run(script, case, False)
            results.append(dict(case=case, inspector=label, prune=False, **result))
            print(case, label, result['exit'], ','.join(result['oracleProblems']), flush=True)
    for case in ['positive', 'all-nine-declared-none-js-and-none-pdfs', 'full-nojs-declared-none-and-none-pdf', 'swap-js-nojs-metadata', 'js-integer-not-boolean', 'level-wrong-theme', 'level-wrong-background', 'level-wrong-opened']:
        for label, script in [('exact', base), ('prototype', patched)]:
            result = run(script, case, True)
            results.append(dict(case=case, inspector=label, prune=True, **result))
            print(case, label, 'prune', result['exit'], ','.join(result['oracleProblems']), flush=True)
    Path(output).write_text(json.dumps(dict(pymupdf=fitz.__doc__, scripts={label: hashlib.sha256(Path(path).read_bytes()).hexdigest() for label, path in [('exact',base), ('prototype',patched)]}, results=results), ensure_ascii=False, indent=2)+'\n')
    assert all(not r['oracleProblems'] and r['exit'] == 0 for r in results if r['case'] == 'positive')
    assert all(r['oracleProblems'] for r in results if r['case'] != 'positive')
    exact_pass = {'positive', 'duplicate-none-missing-full-nojs', 'duplicate-minor-js-missing-nojs',
                  'all-nine-declared-none-js-and-none-pdfs', 'full-nojs-declared-none-and-none-pdf', 'swap-full-nojs-none-js-records-and-pdfs',
                  'swap-js-nojs-metadata', 'js-integer-not-boolean', 'matrix-wrong-theme',
                  'matrix-wrong-background', 'matrix-wrong-opened', 'level-wrong-theme', 'level-wrong-background', 'level-wrong-opened', 'none-minor-pdfs-swapped-only'}
    prototype_pass = {'positive', 'js-integer-not-boolean', 'level-wrong-theme', 'level-wrong-background', 'level-wrong-opened', 'none-minor-pdfs-swapped-only'}
    for result in results:
        expected_pass = result['case'] in (exact_pass if result['inspector'] == 'exact' else prototype_pass)
        assert (result['exit'] == 0) == expected_pass, result
        if result['case'] == 'positive':
            assert len(result['matrixTextHashes']) == 8 and len(set(result['matrixTextHashes'].values())) == 1
            if result['prune']:
                assert result['pdfsRemaining'] == ['dark-no-backgrounds-closed.pdf', 'dark-no-backgrounds-open.pdf']
        if result['prune'] and result['case'] != 'positive':
            assert len(result['pdfsRemaining']) == (2 if expected_pass else 17), result


if __name__ == '__main__': main()
