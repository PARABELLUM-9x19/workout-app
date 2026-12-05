// Stop hook: 코드가 바뀐 채로 끝내려 하면 npm test를 돌리고, 실패하면 종료를 막는다 (원칙 8).
import { execSync } from 'node:child_process';

const input = JSON.parse(await new Promise(r => { let s = ''; process.stdin.on('data', d => s += d).on('end', () => r(s || '{}')); }));
if (input.stop_hook_active) process.exit(0); // 이미 한 번 막았으면 무한 반복 방지

const changed = execSync('git status --porcelain', { encoding: 'utf8' })
  .split('\n').some(l => /\.(js|mjs|html|css)$/.test(l.trim()));
if (!changed) process.exit(0);

try {
  execSync('npm test', { stdio: 'pipe', encoding: 'utf8' });
} catch (e) {
  process.stderr.write('테스트 실패. 고치고 다시 끝내:\n' + String(e.stdout || '').slice(-3000) + String(e.stderr || '').slice(-1000));
  process.exit(2);
}
