// 오픈소스 라이선스 화면 (/legal/licenses). 목록은 scripts/build-licenses.mjs가 만든 licenses.json이에요.
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Screen } from '@/components/screen';
import { Card, T } from '@/components/ui';
import { C } from '@/constants/theme';
import data from '@/lib/licenses.json';
import { useStore } from '@/lib/store';

type Pkg = { name: string; version: string; license: string; copyright: string[] };
const PACKAGES = data.packages as Pkg[];
const TEXTS = data.texts as Record<string, string>;
// 많이 쓰인 라이선스부터
const LICENSES = Object.keys(TEXTS).sort((a, b) => count(b) - count(a) || a.localeCompare(b));
function count(l: string) { return PACKAGES.filter(p => p.license === l).length; }

export default function LicensesScreen() {
  const { t } = useStore();
  const [open, setOpen] = useState<string | null>(null);
  return (
    <Screen back={t('back.list')}>
      <View style={{ gap: 14 }}>
        <T v="h2">{t('legal.licenses')}</T>
        <T v="small">{t('licenses.intro')}</T>
        <Card style={{ gap: 10 }}>
          {PACKAGES.map(p => (
            <View key={`${p.name}@${p.version}`} style={{ gap: 2 }}>
              <T v="small" style={{ color: C.fg }}>{p.name}{p.version ? ` ${p.version}` : ''} · {p.license}</T>
              {p.copyright.map(c => <T key={c} v="xs">{c}</T>)}
            </View>
          ))}
        </Card>
        <T v="sec">{t('licenses.texts')}</T>
        {LICENSES.map(l => (
          <Card key={l} style={{ gap: 8 }}>
            <Pressable onPress={() => setOpen(open === l ? null : l)} accessibilityRole="button">
              <T v="title">{l}</T>
              <T v="xs" style={{ color: C.primary }}>{t(open === l ? 'licenses.hide' : 'licenses.show')}</T>
            </Pressable>
            {open === l && <T v="xs" style={{ color: C.fg }}>{TEXTS[l]}</T>}
          </Card>
        ))}
      </View>
    </Screen>
  );
}
