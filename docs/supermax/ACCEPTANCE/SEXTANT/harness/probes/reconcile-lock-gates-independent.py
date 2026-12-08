#!/usr/bin/env python3
"""Read-only exact-Git-object npm ci/guard screen; needs Node 24 and npm 11.

Usage: python3 reconcile-lock-gates-independent.py /absolute/path/to/npm-cli.js output.json
For npm's node shebang to resolve Node 24, prepend its bin to PATH. Isolated
scratch directories; no package files in the checkout are modified.
"""
import hashlib
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

NODE = 'node'
NPM = str(Path(sys.argv[1]).resolve())
OUT = Path(sys.argv[2]).resolve()
REFS = {
    'main': '6edf0d4a2052202238e9779010a1452893c24b39',
    'candidate': '34daf42a174e0e5bccaf9e90be41262a026207b6',
    'axiom': '85959ef62961147756540c9d1a037d14485e2c35',
    'reader': 'a807c3a4f7bf473a16dcf5711b2c191b82bc3121',
}

def git(*args):
    return subprocess.run(['git', *args], check=True, stdout=subprocess.PIPE).stdout

def blob(ref, path): return git('show', f'{ref}:{path}')

def run(cmd, cwd):
    result = subprocess.run(cmd, cwd=cwd, text=True, capture_output=True, timeout=180)
    return {'exit': result.returncode, 'stdoutTail': result.stdout[-3000:], 'stderrHead': result.stderr[:7000], 'stderrTail': result.stderr[-7000:]}

def main():
    results = {}
    mt = subprocess.run(['git','merge-tree','--write-tree',REFS['main'],REFS['candidate']], capture_output=True, text=True)
    assert mt.returncode == 1, mt.stderr
    tree = mt.stdout.splitlines()[0]
    assert len(tree) == 40
    conflict_paths = sorted(set(line.split('\t',1)[1] for line in mt.stdout.splitlines() if '\t' in line and line.startswith('100')))
    assert conflict_paths == ['.github/workflows/secret-scan.yml', '.gitleaks.toml', 'tests/lint-toolchain.test.mjs', 'tests/workflow-security-contract.test.mjs']
    refs = {**REFS, 'automatic-conflicted-tree': tree}
    with tempfile.TemporaryDirectory(prefix='sextant-lock-screen-') as temp:
        for name, ref in refs.items():
            d = Path(temp, name); d.mkdir()
            files = {}
            for filename in ['package.json','package-lock.json','.npmrc']:
                value = blob(ref, filename)
                (d / filename).write_bytes(value)
                files[filename] = hashlib.sha256(value).hexdigest()
            pkg = json.loads((d/'package.json').read_text()); lock = json.loads((d/'package-lock.json').read_text())
            root = lock['packages']['']
            direct = {}
            for dep in ['motion','next','@next/eslint-plugin-next','typescript-eslint','esbuild']:
                values = [(pkg.get(kind) or {}).get(dep) for kind in ['dependencies','devDependencies']]
                lockvalues = [(root.get(kind) or {}).get(dep) for kind in ['dependencies','devDependencies']]
                direct[dep] = {'manifest': next((v for v in values if v), None), 'lockRoot': next((v for v in lockvalues if v), None)}
            command = [NODE,NPM,'ci','--dry-run','--ignore-scripts','--no-audit','--no-fund']
            dry = run(command,d)
            results[name] = {'ref':ref,'files':files,'testCommand':pkg['scripts']['test'],
                             'allowScripts':pkg.get('allowScripts'), 'direct':direct,'dryRun':dry}
            print(name, 'dry-run', dry['exit'], flush=True)
        # Actual installs in disposable scratch: candidate positive control,
        # then AXIOM negative. Lifecycle intentionally suppressed in both.
        results['candidate']['actualIgnoreScripts'] = run([NODE,NPM,'ci','--ignore-scripts','--no-audit','--no-fund'], Path(temp,'candidate'))
        print('candidate actual --ignore-scripts',results['candidate']['actualIgnoreScripts']['exit'],flush=True)
        # AXIOM actual install to establish this is not
        # just --dry-run's validation behavior. Suppressing scripts is a limit.
        results['axiom']['actualIgnoreScripts'] = run([NODE,NPM,'ci','--ignore-scripts','--no-audit','--no-fund'], Path(temp,'axiom'))
        print('axiom actual --ignore-scripts',results['axiom']['actualIgnoreScripts']['exit'],flush=True)
        # Node built-in runner, actual candidate test, healthy AXIOM lock and
        # one mutated native-binding libc field. No project dependencies needed.
        guard = Path(temp,'guard'); (guard/'tests').mkdir(parents=True)
        (guard/'tests/lock-libc.test.mjs').write_bytes(blob(REFS['candidate'],'tests/lock-libc.test.mjs'))
        lock = json.loads(blob(REFS['axiom'],'package-lock.json'))
        def guard_run(data):
            (guard/'package-lock.json').write_text(json.dumps(data))
            return run([NODE,'--test','tests/lock-libc.test.mjs'], guard)
        healthy = guard_run(lock)
        assert lock['packages']['node_modules/@next/swc-linux-x64-gnu']['libc'] == ['glibc']
        del lock['packages']['node_modules/@next/swc-linux-x64-gnu']['libc']
        mutated = guard_run(lock)
        print('actual lock guard: healthy',healthy['exit'],'mutated',mutated['exit'],flush=True)
    report = {'node':subprocess.check_output([NODE,'--version'],text=True).strip(),
              'npm':subprocess.check_output([NODE,NPM,'--version'],text=True).strip(),
              'conflictedTree':tree, 'conflictPaths':conflict_paths, 'results':results,
              'lockGuard':{'healthy':healthy,'missingLibc':mutated},
              'limitations':'dry-run is manifest/lock test, not final merge, lifecycle, audit, build or product acceptance'}
    OUT.parent.mkdir(parents=True, exist_ok=True); OUT.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
    assert all(results[name]['dryRun']['exit']==0 for name in ('main','candidate','automatic-conflicted-tree','reader'))
    assert results['candidate']['actualIgnoreScripts']['exit'] == 0
    assert results['axiom']['dryRun']['exit'] != 0 and results['axiom']['actualIgnoreScripts']['exit'] != 0
    assert 'EUSAGE' in results['axiom']['dryRun']['stderrHead']
    assert healthy['exit']==0 and mutated['exit']==1 and '@next/swc-linux-x64-gnu' in mutated['stdoutTail']
    candidate_tokens = results['candidate']['testCommand'].split()
    axiom_tokens = results['axiom']['testCommand'].split()
    assert all(f'tests/{name}.test.mjs' in candidate_tokens and f'tests/{name}.test.mjs' not in axiom_tokens for name in ('brand-name','lock-libc'))

if __name__ == '__main__': main()
