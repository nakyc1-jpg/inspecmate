// 지원자 카드 안 "리뷰 보기": 다른 의뢰인이 남긴 최근 리뷰 글 (2026-12-23 YC)
// 의뢰인 이름은 보이지 않고 별점·글·날짜만 보여요.
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { C } from '@/constants/theme';
import { DEMO_REVIEWS, type MateReview } from '@/lib/domain';
import { loadMateReviews } from '@/lib/live';
import { useStore } from '@/lib/store';

import { Stars, T } from './ui';

export function MateReviews({ mateId }: { mateId: string }) {
  const { t, live, fmtDate } = useStore();
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<MateReview[] | null>(null);
  const [failed, setFailed] = useState(false);

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (!next || list) return;
    if (!live) { setList(DEMO_REVIEWS[mateId] ?? []); return; }
    try { setList(await loadMateReviews(mateId)); } catch { setFailed(true); setList([]); }
  }

  return (
    <View style={{ gap: 8 }}>
      <Pressable onPress={toggle} accessibilityRole="button" accessibilityState={{ expanded: open }} hitSlop={6}>
        <T v="small" style={{ color: C.primary, fontWeight: '700' }}>{open ? t('rev.hide') : t('rev.show')}</T>
      </Pressable>
      {open && (
        list === null ? <T v="xs">{t('rev.loading')}</T>
        : list.length === 0 ? <T v="xs">{failed ? t('rev.failed') : t('rev.none')}</T>
        : list.map((r, i) => (
          <View key={i} style={{ gap: 2, borderLeftWidth: 3, borderLeftColor: C.line, paddingLeft: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Stars n={r.stars} size={12} />
              <T v="xs">· {fmtDate(r.at)}</T>
            </View>
            <T v="small">{r.text}</T>
          </View>
        ))
      )}
    </View>
  );
}
