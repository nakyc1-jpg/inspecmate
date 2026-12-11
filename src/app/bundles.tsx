// 3회 묶음권: 같은 등급 3회를 10% 할인해 미리 구매하고, 내 쿠폰(남은 장수·유효기간)을 봅니다.
import { router } from 'expo-router';
import { useState } from 'react';

import { Screen } from '@/components/screen';
import { Button, Callout, Card, Pill, Row, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { BUNDLE_SIZE, TIERS, bundlePrice, money, type TierId } from '@/lib/domain';
import { formatFullDate, type Key } from '@/lib/i18n';
import { useStore } from '@/lib/store';

export default function Bundles() {
  const { live, promos, buyBundle, showToast, t, lang } = useStore();
  const [busy, setBusy] = useState<TierId | null>(null);

  async function buy(tier: TierId) {
    setBusy(tier);
    const ok = await buyBundle(tier);
    setBusy(null);
    if (ok !== null) showToast(t(ok ? 'bundle.bought' : 'bundle.notYet')); // null: 오류 안내가 이미 떠 있음
  }

  // 등급별 남은 쿠폰 (유효기간이 가장 빠른 날짜 표시)
  const mine = TIERS.map(tier => {
    const list = promos.credits.filter(c => c.tier === tier.id);
    return { tier: tier.id, n: list.length, first: list[0]?.expiresAt };
  }).filter(r => r.n > 0);

  return (
    <Screen back={t('back.list')}>
      <T v="h2">{t('bundle.title')}</T>
      <T v="muted">{t('bundle.body')}</T>

      <T v="sec">{t('bundle.mine')}</T>
      {mine.length === 0 && <T v="muted">{t('bundle.none')}</T>}
      {mine.map(r => (
        <Card key={r.tier}>
          <T v="title">{t('bundle.row', { tier: t(`tier.${r.tier}` as Key), n: r.n })}</T>
          {r.first && <T v="xs">{t('bundle.until', { date: formatFullDate(r.first, lang) })}</T>}
        </Card>
      ))}

      {TIERS.map(tier => {
        const total = bundlePrice(tier.id);
        return (
          <Card key={tier.id}>
            <Row between>
              <Row>
                <T v="title">{t(`tier.${tier.id}` as Key)} × {BUNDLE_SIZE}</T>
                {tier.popular && <Pill label={t('tier.tag')} tone="blue" />}
              </Row>
              <T v="title" style={{ fontSize: 17 }}>{money(total)}</T>
            </Row>
            <T v="xs">{t(`tier.${tier.id}.desc` as Key)}</T>
            <Row between>
              <T v="small" style={{ color: C.muted, textDecorationLine: 'line-through' }}>{t('bundle.was', { amount: money(tier.price * BUNDLE_SIZE) })}</T>
              <T v="small" style={{ fontWeight: '600' }}>{t('bundle.each', { amount: money(Math.round((total / BUNDLE_SIZE) * 100) / 100) })}</T>
            </Row>
            <Button small label={t(live ? 'bundle.buy' : 'bundle.buyDemo', { amount: money(total) })} disabled={!!busy} onPress={() => buy(tier.id)} />
          </Card>
        );
      })}

      <Callout>{t('bundle.rules')}</Callout>
      <Button kind="ghost" small label={t('legal.refunds')} onPress={() => router.push('/legal/refunds')} />
    </Screen>
  );
}
