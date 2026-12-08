import { View } from 'react-native';

import { MateSetup } from '@/components/mate-setup';
import { Screen } from '@/components/screen';
import { Callout, Card, FeeLine, ICONS, MateCard, Row, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { ACTIVE_MATE_STATUSES, money, payout, type Job } from '@/lib/domain';
import type { Key } from '@/lib/i18n';
import { useStore } from '@/lib/store';

const sum = (arr: Job[]) => +arr.reduce((a, j) => a + payout(j), 0).toFixed(2);

export default function MateEarnings() {
  const { jobs, mates, meId, t, fmtDate } = useStore();
  const mine = jobs.filter(j => j.mateId === meId && j.paid);
  const paid = mine.filter(j => j.status === 'completed');
  const pending = mine.filter(j => ACTIVE_MATE_STATUSES.includes(j.status));
  return (
    <Screen>
      <T v="h2">{t('earn.title')}</T>
      <MateSetup />
      <Row style={{ alignItems: 'stretch' }}>
        <Card style={{ flex: 1, gap: 4 }}><T v="xs">{t('earn.available')}</T><T v="big" style={{ fontSize: 24 }}>{money(sum(paid))}</T></Card>
        <Card style={{ flex: 1, gap: 4 }}><T v="xs">{t('earn.pending')}</T><T v="big" style={{ fontSize: 24, color: C.muted }}>{money(sum(pending))}</T></Card>
      </Row>
      <Callout icon={ICONS.wallet}>{t('earn.note')}</Callout>
      <T v="sec">{t('earn.history')}</T>
      <Card style={{ gap: 0, paddingVertical: 4 }}>
        {[...pending, ...paid].map((j, i) => (
          <Row key={j.id} between style={{ paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
            <View style={{ flex: 1 }}>
              <T v="small" style={{ fontWeight: '600' }} numberOfLines={1}>{j.address}, {j.suburb}</T>
              <T v="xs">{fmtDate(j.date)} · {t(`status.${j.status}` as Key)}</T>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <T v="small" style={{ fontWeight: '600', color: j.status === 'completed' ? C.green : C.muted }}>+{money(payout(j))}</T>
              <FeeLine job={j} />
            </View>
          </Row>
        ))}
      </Card>
      {mates[meId] && <MateCard m={mates[meId]} />}
    </Screen>
  );
}
