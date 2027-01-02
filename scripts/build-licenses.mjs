// 앱에 들어가는 오픈소스 패키지의 라이선스 목록(src/lib/licenses.json)을 만들어요.
// 앱의 "오픈소스 라이선스" 화면이 이 파일을 보여 줘요.
// 패키지를 추가·업데이트한 뒤 한 번 실행해 주세요 (npm install 다음에):
//   node scripts/build-licenses.mjs
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const own = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).name;

// 개발용 도구(devDependencies)는 빼고, 앱이 쓰는 패키지와 그 하위 패키지만
let out = '';
try {
  out = execFileSync('npm', ['ls', '--omit=dev', '--all', '--parseable'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
} catch (e) {
  out = e.stdout ?? ''; // npm ls는 경고가 있어도 목록은 줘요
}
const dirs = [...new Set(out.split('\n').map(s => s.trim()).filter(d => d && d.includes('node_modules')))];

const licenseText = f => readFileSync(f, 'utf8').replace(/\r\n/g, '\n').trim();
const findLicenseFile = dir => {
  const f = readdirSync(dir).find(n => /^(licen[cs]e|copying)(\.|-|$)/i.test(n));
  return f ? join(dir, f) : null;
};
const isCopyright = l => /^\s*(copyright|\(c\)|©)/i.test(l);

const seen = new Map();
const texts = {}; // 라이선스 종류별 본문 (저작권 줄은 패키지별로 따로 보관)
for (const dir of dirs) {
  const pj = join(dir, 'package.json');
  if (!existsSync(pj)) continue;
  const p = JSON.parse(readFileSync(pj, 'utf8'));
  if (!p.name || p.name === own || p.private) continue;
  const key = `${p.name}@${p.version}`;
  if (seen.has(key)) continue;
  let license = typeof p.license === 'string' ? p.license : p.license?.type ?? (Array.isArray(p.licenses) ? p.licenses.map(l => l.type ?? l).join(' OR ') : 'UNKNOWN');
  const file = findLicenseFile(dir);
  const body = file ? licenseText(file) : '';
  const copyright = [...new Set(body.split('\n').filter(isCopyright).map(l => l.trim()))].slice(0, 3);
  if (body && !texts[license]) texts[license] = body.split('\n').filter(l => !isCopyright(l)).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  seen.set(key, { name: p.name, version: p.version, license, copyright });
}

// 패키지 안에 함께 들어 있는 글꼴 (패키지 자체는 MIT, 글꼴 파일은 SIL Open Font License)
const fonts = [
  { name: 'Poppins (font)', version: '', license: 'OFL-1.1', copyright: ['Copyright 2020 The Poppins Project Authors (https://github.com/itfoundry/Poppins)'] },
  { name: 'Inter (font)', version: '', license: 'OFL-1.1', copyright: ['Copyright 2020 The Inter Project Authors (https://github.com/rsms/inter)'] },
];
const ofl = join(root, 'node_modules/@expo-google-fonts/poppins');
const oflFile = existsSync(ofl) ? readdirSync(ofl).map(n => join(ofl, n)).find(f => /OFL|LICEN[CS]E/i.test(f) && /ofl|open font/i.test(readFileSync(f, 'utf8').slice(0, 2000))) : null;
texts['OFL-1.1'] = oflFile ? licenseText(oflFile)
  : 'This Font Software is licensed under the SIL Open Font License, Version 1.1. The full license is available at https://openfontlicense.org.';

const packages = [...seen.values(), ...fonts].sort((a, b) => a.name.localeCompare(b.name));
const used = new Set(packages.map(p => p.license));
for (const k of Object.keys(texts)) if (!used.has(k)) delete texts[k];

writeFileSync(join(root, 'src/lib/licenses.json'), JSON.stringify({ packages, texts }) + '\n');
const counts = {};
for (const p of packages) counts[p.license] = (counts[p.license] ?? 0) + 1;
console.log(`${packages.length} packages`, counts);
