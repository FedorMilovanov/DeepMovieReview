from pathlib import Path
import subprocess,json
root=Path('/tmp/dmr-caption-contract');out=[]
for name,p,old,new,test in [
 ('returned-boilerplate','src/components/film-article/article-view.tsx','      </picture>','      </picture>\n      <figcaption>Авторская иллюстрация · {block.caption}</figcaption>','tests/style-contract.test.mjs'),
 ('lost-accessible-alt','src/components/film-article/article-view.tsx','alt={accessibleImageAlt(view.alt)}','alt=""','tests/style-contract.test.mjs'),
 ('disabled-default-security-rules','.gitleaks.toml','\nuseDefault = true\n','\nuseDefault = false\n','tests/workflow-security-contract.test.mjs')]:
 f=root/p;saved=f.read_bytes()
 try:
  s=saved.decode();assert old in s;f.write_text(s.replace(old,new,1))
  args=['npm','exec','--yes','--package=node@24','--','node','--test']
  if 'style' in test:args+=['--test-name-pattern=reading layout wraps']
  r=subprocess.run(args+[test],cwd=root,text=True,capture_output=True);assert r.returncode==1
  assert 'ERR_ASSERTION' in r.stdout+r.stderr
  Path('/tmp/dmr-cutoff-'+name+'.log').write_text(r.stdout+r.stderr)
  out.append({'mutation':name,'test':test,'exitCode':r.returncode,'detected':True})
 finally:f.write_bytes(saved)
Path('/tmp/dmr-cutoff-negatives.json').write_text(json.dumps(out,indent=2)+'\n')
print(json.dumps(out))
