// 배포 전 sw.js VERSION을 그 배포를 하는 PR 번호로 맞춘다 (PR #172 → v172). 출력: 새 버전.
// 사용: npm run bump -- 172   (PR 먼저 올려 번호 확인 후)
import { readFileSync, writeFileSync } from 'node:fs';
const f = new URL('../sw.js', import.meta.url);
const src = readFileSync(f, 'utf8');
const m = src.match(/const VERSION = 'v(\d+)';/);
if (!m) { console.error('sw.js에서 VERSION을 못 찾음'); process.exit(1); }
const pr = +process.argv[2];
if (!Number.isInteger(pr) || pr <= 0) { console.error('PR 번호를 넣어: npm run bump -- <PR번호>'); process.exit(1); }
if (pr < +m[1]) { console.error(`PR 번호(${pr})가 지금 버전(v${m[1]})보다 작음`); process.exit(1); }
const next = `v${pr}`;
writeFileSync(f, src.replace(m[0], `const VERSION = '${next}';`));
console.log(next);
