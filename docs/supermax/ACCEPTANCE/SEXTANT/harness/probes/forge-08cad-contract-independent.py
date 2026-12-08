#!/usr/bin/env python3
"""Synthetic mutants against exact FORGE-authored guards on isolated copies.
Usage: node 24 in PATH; python3 forge-08cad-contract-independent.py PATCHED_ROOT OUT_JSON
Does not modify PATCHED_ROOT and does not claim workflow execution.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

source = Path(sys.argv[1]).resolve()
out = Path(sys.argv[2]).resolve()
files = ['package.json','package-lock.json','.npmrc','.github/workflows/study-evidence.yml',
         'scripts/loop-src-regression.mjs']
tests = ['tests/package-lock-root-contract.test.mjs','tests/study-evidence-toolchain-contract.test.mjs']
results = {}
with tempfile.TemporaryDirectory(prefix='sextant-forge-contract-') as tmp:
    root = Path(tmp)
    def reset():
        for name in files:
            p=root/name;p.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(source/name,p)
    def run(label,test,expected):
        env={**os.environ,'DMR_PACKAGE_ROOT':str(root)}
        p=subprocess.run(['node','--test',str(source/test)],env=env,text=True,capture_output=True,timeout=60)
        results[label]={'exit':p.returncode,'expected':expected,'stdout':p.stdout,'stderr':p.stderr}
        assert p.returncode==expected,(label,p.returncode,p.stdout,p.stderr)
    reset();run('root-clean',tests[0],0);run('workflow-clean',tests[1],0)
    reset();manifest=json.loads((root/'package.json').read_text());manifest['devDependencies']['esbuild']='0.25.9';(root/'package.json').write_text(json.dumps(manifest));run('manifest-lock-mismatch',tests[0],1)
    reset();manifest=json.loads((root/'package.json').read_text());manifest['allowScripts']['esbuild']=True;(root/'package.json').write_text(json.dumps(manifest));run('esbuild-lifecycle-allow',tests[1],1)
    reset();manifest=json.loads((root/'package.json').read_text());lock=json.loads((root/'package-lock.json').read_text());del manifest['devDependencies']['esbuild'];del lock['packages']['']['devDependencies']['esbuild'];(root/'package.json').write_text(json.dumps(manifest));(root/'package-lock.json').write_text(json.dumps(lock));run('missing-direct-esbuild-root-consistent',tests[0],0);run('missing-direct-esbuild-workflow',tests[1],1)
    reset();f=root/'.github/workflows/study-evidence.yml';s=f.read_text();assert 'npm ci --no-audit' in s;f.write_text(s.replace('npm ci --no-audit','npm ci --ignore-scripts --no-audit',1));run('workflow-ignore-scripts',tests[1],1)
    reset();f=root/'.github/workflows/study-evidence.yml';s=f.read_text();assert 'node-version: 24' in s;f.write_text(s.replace('node-version: 24','node-version: 22',1));run('workflow-node-22',tests[1],1)
    reset();f=root/'.github/workflows/study-evidence.yml';s=f.read_text();assert 'npx playwright-core install --with-deps chromium' in s;f.write_text(s.replace('npx playwright-core install --with-deps chromium','echo missing-chromium',1));run('workflow-browser-provision-removed',tests[1],1)
    reset();(root/'.github/workflows/study-evidence.yml').unlink();run('absent-workflow-explicit-skip',tests[1],0)
    out.parent.mkdir(parents=True,exist_ok=True);out.write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n')
    print({k:v['exit'] for k,v in results.items()})
