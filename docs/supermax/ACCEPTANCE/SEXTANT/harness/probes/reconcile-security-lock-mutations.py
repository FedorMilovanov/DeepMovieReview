#!/usr/bin/env python3
"""Run exact-tree guard positive and isolated negative mutations, not Gitleaks itself.
Usage: python3 reconcile-security-lock-mutations.py EXTRACTED_TREE OUTPUT_JSON
Node 24 must be in PATH. Only temporary copies are modified.
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

source = Path(sys.argv[1]).resolve()
out = Path(sys.argv[2]).resolve()
with tempfile.TemporaryDirectory(prefix='sextant-reconcile-guards-') as tmp:
    root = Path(tmp)
    for name in ['tests/lock-libc.test.mjs', 'tests/workflow-security-contract.test.mjs',
                 'package-lock.json', '.gitleaks.toml', '.github/workflows/secret-scan.yml']:
        p = root / name
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes((source / name).read_bytes())

    def run(test):
        r = subprocess.run(['node', '--test', test], cwd=root, capture_output=True, text=True, timeout=60)
        return {'exit': r.returncode, 'stdout': r.stdout, 'stderr': r.stderr}

    result = {'lock_original': run('tests/lock-libc.test.mjs'),
              'security_original': run('tests/workflow-security-contract.test.mjs')}
    lock = json.loads((root/'package-lock.json').read_text())
    del lock['packages']['node_modules/@next/swc-linux-x64-gnu']['libc']
    (root/'package-lock.json').write_text(json.dumps(lock))
    result['missing_libc_mutation'] = run('tests/lock-libc.test.mjs')
    config = root/'.gitleaks.toml'
    original = config.read_text()
    assert 'condition = "AND"' in original
    config.write_text(original.replace('condition = "AND"', 'condition = "OR"'))
    result['allowlist_or_mutation'] = run('tests/workflow-security-contract.test.mjs')
    assert result['lock_original']['exit'] == 0 and result['security_original']['exit'] == 0
    assert result['missing_libc_mutation']['exit'] != 0
    assert '@next/swc-linux-x64-gnu' in result['missing_libc_mutation']['stdout']
    assert result['allowlist_or_mutation']['exit'] != 0
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(result, ensure_ascii=False, indent=2)+'\n')
    print({k: v['exit'] for k, v in result.items()})
