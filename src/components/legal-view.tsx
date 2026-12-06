// 약관·환불·개인정보 문서 본문 (앱 안 화면과 로그인 화면에서 함께 사용)
import { View } from 'react-native';

import { C } from '@/constants/theme';
import { LEGAL_VERSION, legalDoc, type LegalId } from '@/lib/legal';
import { useStore } from '@/lib/store';

import { Callout, Card, T } from './ui';

export function LegalBody({ id }: { id: LegalId }) {
  const { t, lang } = useStore();
  const doc = legalDoc(id, lang);
  return (
    <View style={{ gap: 14 }}>
      <T v="h2">{doc.title}</T>
      <T v="xs">{t('legal.updated', { date: LEGAL_VERSION })}</T>
      <Callout tone="amber">{t('legal.draft')}</Callout>
      <Card style={{ gap: 16 }}>
        {doc.sections.map(s => (
          <View key={s.h} style={{ gap: 6 }}>
            <T v="title">{s.h}</T>
            {s.p.map((p, i) => <T key={i} v="small" style={{ color: C.fg }}>{p}</T>)}
          </View>
        ))}
      </Card>
    </View>
  );
}
