// 의뢰 신청서의 "추가 정보 (선택)" (2026-12-25 YC: 선택 칸은 접어 두고 꼭 필요한 칸만 먼저 보여 줘요)
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { C, R } from '@/constants/theme';
import { useStore } from '@/lib/store';

import { Icon, ICONS, T } from './ui';

export function MoreInfo({ filled, children }: { filled: number; children: ReactNode }) {
  const { t } = useStore();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ borderWidth: 1, borderColor: C.line, borderRadius: R.card, backgroundColor: C.surface }}>
      <Pressable onPress={() => setOpen(o => !o)} accessibilityRole="button" accessibilityState={{ expanded: open }}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <T v="body" style={{ fontWeight: '600' }}>{t('more.title')}</T>
          <T v="xs">{filled > 0 ? t('more.filled', { n: filled }) : t('more.hint')}</T>
        </View>
        <View style={{ transform: [{ rotate: open ? '-90deg' : '90deg' }] }}>
          <Icon name={ICONS.chevron} color={C.muted} size={16} />
        </View>
      </Pressable>
      {open && <View style={{ gap: 14, paddingHorizontal: 14, paddingBottom: 14 }}>{children}</View>}
    </View>
  );
}
