import { router } from 'expo-router';

import { Screen } from '@/components/screen';
import { Button, Card, ICONS, Icon, KV, Row, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { useStore } from '@/lib/store';

const ITEMS = [
  [ICONS.shield, '인증된 Mate만 활동', '신분증과 셀카 대조, ABN 등록을 거친 Mate만 일감을 받을 수 있어요. 신원조회를 마친 Mate는 배지로 표시됩니다.'],
  [ICONS.lock, '확인 후 지급되는 안심 결제', '결제 금액은 Inspecmate가 보관하고, 리포트를 확인한 뒤에 지급돼요.'],
  [ICONS.pin, '현장 GPS 체크인', '매물 반경 안에서만 체크인할 수 있고, 사진마다 촬영 시각이 남아요.'],
  [ICONS.info, '표준 체크리스트', '모든 리포트가 같은 8개 항목으로 작성돼 매물끼리 비교하기 쉬워요.'],
] as const;

export default function Trust() {
  const { reset, showToast } = useStore();
  return (
    <Screen>
      <T v="h2">Inspecmate 안심 보장</T>
      {ITEMS.map(([icon, title, desc]) => (
        <Card key={title}>
          <Row><Icon name={icon} color={C.primary} /><T v="title">{title}</T></Row>
          <T v="muted">{desc}</T>
        </Card>
      ))}
      <Card>
        <T v="sec">환불 기준</T>
        <KV rows={[
          ['미방문', 'Mate가 오지 않으면 전액 환불'],
          ['중개인', '중개인 측 취소 시 전액 환불'],
          ['24h 전', '24시간 전 취소는 전액 환불'],
          ['24h 이내', '수수료 일부 차감 (기준 확정 전)'],
        ]} />
      </Card>
      <Button kind="ghost" label="데모 데이터 초기화" onPress={() => { reset(); showToast('데모 데이터를 처음 상태로 돌렸어요.'); router.replace('/'); }} />
    </Screen>
  );
}
