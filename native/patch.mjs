// `npx cap add android`로 만든 android/ 에 핏로그용 설정을 입힘 (CI에서 실행, android/는 커밋 안 함)
// - 고정 서명 키(native/debug.keystore)로 서명: 업데이트 때 덮어 설치되려면 키가 같아야 함
// - 정확한 시각 알람 권한, 앱 아이콘(icon-512.png), 알림 작은 아이콘
import { readFileSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const A = 'android/app';
const edit = (f, fn) => writeFileSync(f, fn(readFileSync(f, 'utf8')));
const must = (s, a) => { if (!s.includes(a)) throw new Error(`패치 지점 없음: ${a}`); return s; };

edit(`${A}/build.gradle`, (s) => {
  must(s, 'versionCode 1'); must(s, 'minifyEnabled true'); must(s, 'buildTypes {');
  return s
    .replace('versionCode 1', `versionCode ${process.env.GITHUB_RUN_NUMBER || 1}`)
    .replace('buildTypes {', `signingConfigs {
        fitlog {
            storeFile file('../../debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }
    buildTypes {`)
    .replace('minifyEnabled true', 'minifyEnabled false\n            signingConfig signingConfigs.fitlog');
});

edit(`${A}/src/main/AndroidManifest.xml`, (s) => must(s, '</manifest>').replace('</manifest>', '    <uses-permission android:name="android.permission.USE_EXACT_ALARM" />\n</manifest>'));

const res = `${A}/src/main/res`;
rmSync(`${res}/mipmap-anydpi-v26`, { recursive: true, force: true }); // 어댑티브 아이콘 대신 우리 아이콘 그대로
for (const [d, px] of [['mdpi', 48], ['hdpi', 72], ['xhdpi', 96], ['xxhdpi', 144], ['xxxhdpi', 192]]) {
  for (const n of ['ic_launcher', 'ic_launcher_round']) execFileSync('convert', ['../icon-512.png', '-resize', `${px}x${px}`, `${res}/mipmap-${d}/${n}.png`]);
}
mkdirSync(`${res}/drawable`, { recursive: true });
writeFileSync(`${res}/drawable/ic_stat_fitlog.xml`, `<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">
  <path android:strokeColor="#FFFFFF" android:strokeWidth="1.8" android:strokeLineCap="round" android:pathData="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>
</vector>
`);
console.log('patched');
