// 홈페이지 법률 페이지(website/**/legal/*)를 앱 문서(src/lib/legal.ts)로 채워요.
// 앱과 홈페이지가 늘 같은 내용을 보여 주도록, legal.ts를 고친 뒤 이 스크립트를 한 번 실행해 주세요.
//   node scripts/build-legal-pages.mts
// 페이지의 머리글·메뉴·바닥글은 그대로 두고, 날짜·안내 상자·목차·본문만 바꿔요.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { LEGAL_VERSION, legalDoc, type LegalDoc } from '../src/lib/legal.ts';

type Lang = 'en' | 'ko' | 'ja' | 'zh' | 'es';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const LANGS: Lang[] = ['en', 'ko', 'ja', 'zh', 'es'];

/** 앱의 "검토용 초안" 안내 문구를 언어별 번역 파일에서 그대로 가져와요 */
function draftNote(lang: Lang): string {
  const file = lang === 'en' || lang === 'ko' ? 'i18n.ts' : `i18n-${lang}.ts`;
  const src = readFileSync(join(root, 'src/lib', file), 'utf8');
  const all = [...src.matchAll(/'legal\.draft': (['"])(.*?)\1,/g)].map(m => m[2].replace(/\\'/g, "'"));
  // i18n.ts 안에는 영어가 먼저, 한국어가 나중에 있어요
  const text = lang === 'ko' ? all[1] : all[0];
  if (!text) throw new Error(`legal.draft not found for ${lang}`);
  return text;
}

/** Mate 약관·커뮤니티 가이드는 이용약관의 해당 조항을 그대로 보여 줘요 */
const PART_OF_TERMS: Record<Lang, { mate: string; community: string; link: string }> = {
  en: {
    mate: 'These are the parts of our Terms of Use that apply to Mates. They are part of the Terms of Use, which also apply to you.',
    community: 'These are the rules for everyone on Inspecto, taken from our Terms of Use. Breaking them can lead to content being removed or an account being suspended.',
    link: 'Read the full Terms of Use',
  },
  ko: {
    mate: '이용약관 중 Mate에게 적용되는 부분이에요. 이용약관의 일부이고, 이용약관 전체도 함께 적용돼요.',
    community: 'Inspecto를 쓰는 모든 분이 지켜야 하는 규칙으로, 이용약관에서 가져왔어요. 어기면 글이 지워지거나 계정이 정지될 수 있어요.',
    link: '이용약관 전체 보기',
  },
  ja: {
    mate: '利用規約のうち、Mateに適用される部分です。利用規約の一部であり、利用規約全体もあわせて適用されます。',
    community: 'Inspectoを使うすべての人が守るルールで、利用規約から抜粋しています。違反すると投稿が削除されたり、アカウントが停止されたりすることがあります。',
    link: '利用規約の全文を読む',
  },
  zh: {
    mate: '这是服务条款中适用于 Mate 的部分。它们是服务条款的一部分,完整的服务条款同样适用于您。',
    community: '这是每位 Inspecto 用户都要遵守的规则,摘自服务条款。违反规则可能导致内容被删除或账户被停用。',
    link: '阅读完整的服务条款',
  },
  es: {
    mate: 'Estas son las partes de nuestros Términos de uso que se aplican a los Mates. Forman parte de los Términos de uso, que también se aplican a ti.',
    community: 'Estas son las normas para todos en Inspecto, tomadas de nuestros Términos de uso. Incumplirlas puede llevar a que se elimine contenido o se suspenda una cuenta.',
    link: 'Leer los Términos de uso completos',
  },
};

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** 문장 속 이메일·웹 주소를 링크로 */
const linkify = (s: string) => esc(s)
  .replace(/([\w.+-]+@[\w-]+(?:\.[\w-]+)+)/g, '<a href="mailto:$1">$1</a>')
  .replace(/\b(oaic\.gov\.au)\b/g, '<a href="https://www.oaic.gov.au" rel="noopener">$1</a>');

function sectionHtml(h: string, p: string[], n: number, extra = ''): string {
  const out: string[] = [];
  let list: string[] = [];
  const flush = () => { if (list.length) { out.push(`<ul>${list.map(li => `<li>${linkify(li)}</li>`).join('')}</ul>`); list = []; } };
  for (const para of p) {
    if (para.startsWith('• ')) list.push(para.slice(2));
    else { flush(); out.push(`<p>${linkify(para)}</p>`); }
  }
  flush();
  return `        <section class="legal-section" id="s${n}">\n          <h2>${esc(h)}</h2>\n          ${out.join('\n          ')}${extra}\n        </section>`;
}

function pageDoc(page: string, lang: Lang): { sections: { h: string; p: string[] }[]; intro?: string; termsLink?: string } {
  const get = (id: 'terms' | 'refunds' | 'privacy' | 'delete'): LegalDoc => legalDoc(id, lang as never);
  switch (page) {
    case 'terms': return get('terms');
    case 'refunds': return get('refunds');
    case 'privacy': return get('privacy');
    case 'delete-account': return get('delete');
    // 이용약관 7조(Mate)·10조(문제와 분쟁) / 8조(모두의 규칙)·9조(리포트와 콘텐츠)
    case 'mate-terms': return { sections: [6, 9].map(i => get('terms').sections[i]), intro: PART_OF_TERMS[lang].mate, termsLink: PART_OF_TERMS[lang].link };
    case 'community-guidelines': return { sections: [7, 8].map(i => get('terms').sections[i]), intro: PART_OF_TERMS[lang].community, termsLink: PART_OF_TERMS[lang].link };
    default: throw new Error(page);
  }
}

const PAGES = ['terms', 'refunds', 'privacy', 'mate-terms', 'community-guidelines', 'delete-account'];
let changed = 0;
for (const lang of LANGS) {
  for (const page of PAGES) {
    const file = join(root, 'website', lang === 'en' ? '' : lang, 'legal', page, 'index.html');
    let html = readFileSync(file, 'utf8');
    const doc = pageDoc(page, lang);

    // 1) 최종 수정일
    html = html.replace(/(<p class="legal-meta">[^:：]*[:：]\s*)[^·<]*?(\s·)/, `$1${LEGAL_VERSION}$2`);
    // 2) "마무리 중" 상자 → 앱과 같은 "검토용 초안" 안내
    html = html.replace(/<div class="legal-draft" role="note">[\s\S]*?<\/div><\/div>/,
      `<div class="legal-draft" role="note"><svg aria-hidden="true"><use href="#i-file"/></svg><div><p>${esc(draftNote(lang))}</p></div></div>`);
    // 3) 목차
    html = html.replace(/(<details class="legal-toc"[^>]*>\s*<summary>[^<]*<\/summary>\s*)<ol>[\s\S]*?<\/ol>/,
      `$1<ol>${doc.sections.map((s, i) => `<li><a href="#s${i + 1}">${esc(s.h)}</a></li>`).join('')}</ol>`);
    // 4) 본문
    const termsHref = '../terms/index.html'; // 같은 언어의 이용약관 (바로 옆 폴더)
    const sections = doc.sections.map((s, i) => sectionHtml(s.h, s.p, i + 1)).join('\n');
    const intro = doc.intro ? `        <p class="legal-lang-note legal-terms-note">${esc(doc.intro)} <a href="${termsHref}">${esc(doc.termsLink!)}</a></p>\n` : '';
    const before = html;
    // 번역 페이지 맨 위의 "영어 원문이 우선" 안내(class가 정확히 legal-lang-note인 것)는 그대로 둬요
    html = html.replace(/(<article class="legal-body">)(\s*<p class="legal-lang-note">(?:(?!<\/p>)[\s\S])*<\/p>)?[\s\S]*?(\s*<div class="legal-contact">)/,
      (_m, a, note, b) => `${a}${note ?? ''}\n${intro}${sections}\n     ${b}`);
    if (html === before) throw new Error(`body not replaced: ${file}`);
    if (/legal-placeholder|legal-draft" role="note"><svg aria-hidden="true"><use href="#i-file"\/><\/svg><div><strong>/.test(html)) throw new Error(`placeholder left: ${file}`);
    writeFileSync(file, html);
    changed++;
  }
}
console.log(`Updated ${changed} pages (version ${LEGAL_VERSION}).`);
