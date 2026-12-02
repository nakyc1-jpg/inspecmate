import { View } from 'react-native';

import { Screen } from '@/components/screen';
import { Callout, Card, ICONS, MateCard, Row, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { ACTIVE_MATE_STATUSES, FEE, MATES, ME_MATE, STATUS, fmtDate, money, payout, type Job } from '@/lib/domain';
import { useStore } from '@/lib/store';

const sum = (arr: Job[]) => +arr.reduce((a, j) => a + payout(j), 0).toFixed(2);

export default function MateEarnings() {
  const { jobs } = useStore();
  const mine = jobs.filter(j => j.mateId === ME_MATE);
  const paid = mine.filter(j => j.status === 'completed');
  const pending = mine.filter(j => ACTIVE_MATE_STATUSES.includes(j.status));
  return (
    <Screen>
      <T v="h2">수익</T>
      <Row style={{ alignItems: 'stretch' }}>
        <Card style={{ flex: 1, gap: 4 }}><T v="xs">출금 가능</T><T v="big" style={{ fontSize: 24 }}>{money(sum(paid))}</T></Card>
        <Card style={{ flex: 1, gap: 4 }}><T v="xs">보관 중 (확정 대기)</T><T v="big" style={{ fontSize: 24, color: C.muted }}>{money(sum(pending))}</T></Card>
      </Row>
      <Callout icon={ICONS.wallet}>{`매주 월요일 등록된 호주 은행 계좌로 자동 정산돼요. 의뢰 금액의 ${Math.round((1 - FEE) * 100)}%가 Mate 수익입니다.`}</Callout>
      <T v="sec">내역</T>
      <Card style={{ gap: 0, paddingVertical: 4 }}>
        {[...pending, ...paid].map((j, i) => (
          <Row key={j.id} between style={{ paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
            <View style={{ flex: 1 }}>
              <T v="small" style={{ fontWeight: '600' }} numberOfLines={1}>{j.address}, {j.suburb}</T>
              <T v="xs">{fmtDate(j.date)} · {STATUS[j.status].label}</T>
            </View>
            <T v="small" style={{ fontWeight: '600', color: j.status === 'completed' ? C.green : C.muted }}>+{money(payout(j))}</T>
          </Row>
        ))}
      </Card>
      <MateCard m={MATES[ME_MATE]} />
    </Screen>
  );
}
