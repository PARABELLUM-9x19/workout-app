// 배포 전 점검 한 번에: 테스트 → sw.js 캐시 파일이 전부 있는지 → VERSION이 origin/main보다 올랐는지.
// 사용: npm run ship-check   (통과하면 종료코드 0)
import { readFileSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
const sh = (c) => execSync(c, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
let bad = 0;
const fail = (m) => { console.error('✗ ' + m); bad++; };
try { sh('npm test'); console.log('✓ npm test'); } catch (e) { fail('npm test 실패\n' + (e.stdout ?? '').slice(-1500)); }
const sw = readFileSync('sw.js', 'utf8');
const files = [...sw.match(/const FILES = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]).filter((x) => x !== './');
const missing = files.filter((x) => !existsSync(x));
missing.length ? fail('sw.js FILES에 있는데 없는 파일: ' + missing.join(', ')) : console.log(`✓ sw 캐시 파일 ${files.length}개 존재`);
const ver = (s) => +s.match(/const VERSION = 'v(\d+)'/)[1];
try {
  const main = ver(sh('git show origin/main:sw.js'));
  ver(sw) > main ? console.log(`✓ sw VERSION v${ver(sw)} > main v${main}`) : fail(`sw VERSION이 main(v${main})과 같거나 낮음 → npm run bump`);
} catch { console.log('· origin/main 못 읽어 버전 비교 건너뜀'); }
process.exit(bad ? 1 : 0);
