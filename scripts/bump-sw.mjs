// 배포 전 sw.js VERSION을 1 올린다 (v48 → v49). 출력: 새 버전.
import { readFileSync, writeFileSync } from 'node:fs';
const f = new URL('../sw.js', import.meta.url);
const src = readFileSync(f, 'utf8');
const m = src.match(/const VERSION = 'v(\d+)';/);
if (!m) { console.error('sw.js에서 VERSION을 못 찾음'); process.exit(1); }
const next = `v${+m[1] + 1}`;
writeFileSync(f, src.replace(m[0], `const VERSION = '${next}';`));
console.log(next);
