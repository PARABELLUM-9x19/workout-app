// Stop hook: 코드가 바뀐 채로 끝내려 하면 검사하고, 실패하면 종료를 막는다.
// package.json에 test 스크립트가 있으면 npm test, 없으면 바뀐 .js/.mjs를 node --check.
import { execSync, execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const input = JSON.parse(await new Promise(r => { let s = ''; process.stdin.on('data', d => s += d).on('end', () => r(s || '{}')); }));
if (input.stop_hook_active) process.exit(0); // 한 번 막았으면 무한 반복 방지

const changed = execFileSync('git', ['status', '--porcelain', '--untracked-files=all'], { encoding: 'utf8' })
  .split('\n').map(l => l.slice(3).trim()).filter(f => /\.(m?js|ts|tsx|jsx|html|css)$/.test(f) && !f.startsWith('.claude/'));
if (!changed.length) process.exit(0);

const fail = msg => { process.stderr.write(msg); process.exit(2); };
const pkg = existsSync('package.json') ? JSON.parse(readFileSync('package.json', 'utf8')) : {};
if (pkg.scripts?.test) {
  try { execSync('npm test', { stdio: 'pipe', encoding: 'utf8' }); }
  catch (e) { fail('테스트 실패. 고치고 다시 끝내:\n' + String(e.stdout || '').slice(-3000) + String(e.stderr || '').slice(-1000)); }
} else {
  const errs = [];
  for (const f of changed.filter(f => /\.m?js$/.test(f) && existsSync(f))) {
    try { execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }); } catch (e) { errs.push(f + '\n' + String(e.stderr).slice(0, 800)); }
  }
  if (errs.length) fail('JS 문법 오류. 고치고 다시 끝내:\n' + errs.join('\n'));
}
