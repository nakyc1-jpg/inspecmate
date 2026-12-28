// Mate 등급별 운영 수수료 카드 (수익 화면). 2026-12-28 YC 결정: 시작 20% · 실버 18% · 골드 15% · 플래티넘 12.5%
import { View } from 'react-native';

import { C } from '@/constants/theme';
import { FEE_TIERS, feeTier, nextFeeTier, pctOf } from '@/lib/domain';
import type { Key } from '@/lib/i18n';
import { useStore } from '@/lib/store';

import { Card, T } from './ui';

export function FeeTierCard() {
  const { feeInfo, t, fmtDate } = useStore();
  const tier = feeTier(feeInfo.tier);
  const next = nextFeeTier(tier.id);
  const name = (id: string) => t(`fee.tier.${id}` as Key);
  return (
    <Card style={{ gap: 6 }}>
      <T v="xs">{t('fee.title')}</T>
      <T v="title">{t('fee.rate', { tier: name(tier.id), fee: pctOf(feeInfo.rate), keep: pctOf(1 - feeInfo.rate) })}</T>
      {feeInfo.noShowUntil
        ? <T v="small" style={{ color: C.red }}>{t('fee.noShow', { date: fmtDate(feeInfo.noShowUntil.slice(0, 10)) })}</T>
        : next
          ? <T v="small">{t('fee.next', { tier: name(next.id), fee: pctOf(next.rate), done: next.done, rating: next.rating, myDone: feeInfo.done, myRating: feeInfo.rating ? feeInfo.rating.toFixed(1) : '–' })}</T>
          : <T v="small">{t('fee.top')}</T>}
      <View style={{ gap: 2, paddingTop: 4 }}>
        {FEE_TIERS.map(x => (
          <T key={x.id} v="xs" style={x.id === tier.id ? { color: C.fg, fontWeight: '700' } : undefined}>
            {x.done ? t('fee.row', { tier: name(x.id), done: x.done, rating: x.rating, fee: pctOf(x.rate) }) : t('fee.rowStart', { tier: name(x.id), fee: pctOf(x.rate) })}
          </T>
        ))}
      </View>
      <T v="xs">{t('fee.locked')}</T>
    </Card>
  );
}
