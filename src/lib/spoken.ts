// Mate가 할 수 있는 언어(말하는 언어) 화면 문구.
// 앱 화면 언어(i18n.ts)와 따로 두어서, 언어 이름은 각 언어 고유 표기로 보여줍니다 (어느 화면 언어에서도 자연스럽게).
import { SPOKEN, type SpokenId } from './domain';
import { useStore } from './store';

/** 언어 이름: 그 언어로 쓴 이름 */
export const SPOKEN_NATIVE: Record<SpokenId, string> = { en: 'English', ko: '한국어', ja: '日本語', zh: '中文', es: 'Español' };

const TEXT = {
  en: {
    myTitle: 'Languages I speak',
    myHint: 'Clients see these on your profile. Pick every language you can talk to a client in.',
    saved: 'Languages saved',
    needOne: 'Pick at least one language',
    nudge: 'Add the languages you speak so clients can find you.',
    nudgeCta: 'Set languages',
    prefTitle: 'Mate language (optional, pick any)',
    prefHint: 'Mates who speak any of these are shown first. You can still choose any Mate.',
    prefAny: 'Any',
    prefRow: 'Preferred language',
    speaks: 'Speaks {lang}',
    noneMatch: 'No applicant speaks {lang} yet. You can wait for more Mates or choose another one.',
    mateSees: 'The client would like a Mate who speaks {lang}.',
  },
  ko: {
    myTitle: '내가 할 수 있는 언어',
    myHint: '의뢰인에게 내 프로필과 함께 보여요. 의뢰인과 대화할 수 있는 언어를 모두 골라 주세요.',
    saved: '언어를 저장했어요',
    needOne: '언어를 한 개 이상 골라 주세요',
    nudge: '할 수 있는 언어를 등록하면 의뢰인이 나를 더 쉽게 찾아요.',
    nudgeCta: '언어 등록',
    prefTitle: 'Mate 언어 (선택, 여러 개 가능)',
    prefHint: '고른 언어 중 하나라도 하는 Mate가 먼저 보여요. 다른 Mate도 고를 수 있어요.',
    prefAny: '상관없음',
    prefRow: '원하는 언어',
    speaks: '{lang} 가능',
    noneMatch: '아직 {lang} 가능한 지원자가 없어요. 더 기다리거나 다른 Mate를 골라도 돼요.',
    mateSees: '의뢰인이 {lang} 가능한 Mate를 원해요.',
  },
  ja: {
    myTitle: '話せる言語',
    myHint: '依頼者にはプロフィールと一緒に表示されます。依頼者と会話できる言語をすべて選んでください。',
    saved: '言語を保存しました',
    needOne: '言語を1つ以上選んでください',
    nudge: '話せる言語を登録すると、依頼者に見つけてもらいやすくなります。',
    nudgeCta: '言語を登録',
    prefTitle: 'Mateの言語（任意・複数選択可）',
    prefHint: '選んだ言語のどれかを話すMateが先に表示されます。ほかのMateも選べます。',
    prefAny: '指定なし',
    prefRow: '希望の言語',
    speaks: '{lang}対応',
    noneMatch: '{lang}を話す応募者はまだいません。もう少し待つか、ほかのMateを選んでください。',
    mateSees: '依頼者は{lang}を話すMateを希望しています。',
  },
  zh: {
    myTitle: '我会说的语言',
    myHint: '委托人会在你的资料中看到这些语言。请选择所有你能与委托人交流的语言。',
    saved: '语言已保存',
    needOne: '请至少选择一种语言',
    nudge: '填写你会说的语言，委托人更容易找到你。',
    nudgeCta: '设置语言',
    prefTitle: 'Mate 语言（可选，可多选）',
    prefHint: '会说其中任一种语言的 Mate 会排在前面。你仍然可以选择任何 Mate。',
    prefAny: '不限',
    prefRow: '希望的语言',
    speaks: '会说{lang}',
    noneMatch: '目前还没有会说{lang}的申请者。你可以再等等，或选择其他 Mate。',
    mateSees: '委托人希望 Mate 会说{lang}。',
  },
  es: {
    myTitle: 'Idiomas que hablo',
    myHint: 'Los clientes los ven en tu perfil. Elige todos los idiomas en los que puedes hablar con un cliente.',
    saved: 'Idiomas guardados',
    needOne: 'Elige al menos un idioma',
    nudge: 'Añade los idiomas que hablas para que los clientes te encuentren.',
    nudgeCta: 'Elegir idiomas',
    prefTitle: 'Idioma del Mate (opcional, elige varios)',
    prefHint: 'Los Mates que hablan alguno de estos idiomas aparecen primero. Puedes elegir a cualquier Mate.',
    prefAny: 'Cualquiera',
    prefRow: 'Idioma preferido',
    speaks: 'Habla {lang}',
    noneMatch: 'Todavía ningún candidato habla {lang}. Puedes esperar o elegir a otro Mate.',
    mateSees: 'El cliente prefiere un Mate que hable {lang}.',
  },
} as const;

export type SpokenKey = keyof typeof TEXT.en;

/** 화면 언어에 맞는 문구 함수. 표에 없는 화면 언어는 영어로 */
export function useSpokenT() {
  const { lang } = useStore();
  const table: Record<SpokenKey, string> = (TEXT as Record<string, Record<SpokenKey, string>>)[lang] ?? TEXT.en;
  return (key: SpokenKey, params?: Record<string, string>) =>
    table[key].replace(/\{(\w+)\}/g, (_, k: string) => params?.[k] ?? '');
}

export const spokenList = (ids: SpokenId[]) => SPOKEN.filter(x => ids.includes(x)).map(x => SPOKEN_NATIVE[x]).join(' · ');
/** 의뢰인이 원하는 언어 여러 개를 문장 안에 넣을 때: 'English / 한국어' */
export const prefList = (ids: SpokenId[] = []) => SPOKEN.filter(x => ids.includes(x)).map(x => SPOKEN_NATIVE[x]).join(' / ');
