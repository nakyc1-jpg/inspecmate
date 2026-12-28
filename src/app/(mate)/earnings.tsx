import { View } from 'react-native';

import { FeeTierCard } from '@/components/fee-tier';
import { MateSetup } from '@/components/mate-setup';
import { Screen } from '@/components/screen';
import { Callout, Card, ICONS, MateCard, Row, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { ACTIVE_MATE_STATUSES, money, type Job } from '@/lib/domain';
import type { Key } from '@/lib/i18n';
import { useStore } from '@/lib/store';

/** 이 일감으로 Mate가 받는 돈. 중개인 거부가 승인됐으면 정해진 금액(촬영 거부 = Mate 몫의 75%, 입장 거부 = 가격의 50%) */
const earningOf = (payoutOf: (j: Job) => number) => (j: Job) => (j.status === 'cancelled' && j.lateComp ? j.lateComp.amount
  : j.refusal?.status === 'approved' && j.refusal.mateCents != null ? j.refusal.mateCents / 100 : payoutOf(j));
/** 중개인 입장 거부 보상 (일감은 취소됐지만 Inspecto가 따로 지급) */
const entryComp = (j: Job) => j.status === 'cancelled' && j.refusal?.kind === 'entry' && j.refusal.status === 'approved';
/** 의뢰인이 24시간 안에 취소해서 받는 25% 보상 (2026-12-28 YC) */
const lateComp = (j: Job) => j.status === 'cancelled' && !!j.lateComp;

export default function MateEarnings() {
  const { jobs, mates, meId, t, fmtDate, payoutOf } = useStore();
  const earning = earningOf(payoutOf);
  const sum = (arr: Job[]) => +arr.reduce((a, j) => a + earning(j), 0).toFixed(2);
  const mine = jobs.filter(j => j.mateId === meId && j.paid);
  // 입장 거부 보상은 송금이 끝난 뒤(paid)에만 받은 돈으로 보여요. 준비 중·실패면 보관 중 쪽에
  // 24시간 안 취소 보상도 송금이 끝나야(released) 받은 돈이에요
  const paid = mine.filter(j => j.status === 'completed' || (entryComp(j) && j.refusal?.compStatus === 'paid') || (lateComp(j) && j.lateComp!.paid));
  const pending = mine.filter(j => ACTIVE_MATE_STATUSES.includes(j.status) || (entryComp(j) && j.refusal?.compStatus !== 'paid') || (lateComp(j) && !j.lateComp!.paid));
  return (
    <Screen>
      <T v="h2">{t('earn.title')}</T>
      <MateSetup />
      <Row style={{ alignItems: 'stretch' }}>
        <Card style={{ flex: 1, gap: 4 }}><T v="xs">{t('earn.available')}</T><T v="big" style={{ fontSize: 24 }}>{money(sum(paid))}</T></Card>
        <Card style={{ flex: 1, gap: 4 }}><T v="xs">{t('earn.pending')}</T><T v="big" style={{ fontSize: 24, color: C.muted }}>{money(sum(pending))}</T></Card>
      </Row>
      <FeeTierCard />
      <Callout icon={ICONS.wallet}>{t('earn.note')}</Callout>
      <T v="sec">{t('earn.history')}</T>
      <Card style={{ gap: 0, paddingVertical: 4 }}>
        {[...pending, ...paid].map((j, i) => (
          <Row key={j.id} between style={{ paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
            <View style={{ flex: 1 }}>
              <T v="small" style={{ fontWeight: '600' }} numberOfLines={1}>{j.address}, {j.suburb}</T>
              <T v="xs">{fmtDate(j.date)} · {entryComp(j) ? t(j.refusal?.compStatus === 'paid' ? 'earn.entryComp' : 'earn.entryCompWait')
                : lateComp(j) ? t(j.lateComp!.paid ? 'earn.lateComp' : 'earn.lateCompWait')
                : t(`status.${j.status}` as Key)}</T>
            </View>
            <T v="small" style={{ fontWeight: '600', color: paid.includes(j) ? C.green : C.muted }}>+{money(earning(j))}</T>
          </Row>
        ))}
      </Card>
      {mates[meId] && <MateCard m={mates[meId]} />}
    </Screen>
  );
}
