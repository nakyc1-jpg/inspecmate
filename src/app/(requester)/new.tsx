import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Checkbox, Field } from '@/components/form';
import { Screen } from '@/components/screen';
import { Button, Callout, Card, ICONS, KV, Pill, Row, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { TIERS, addDays, fmtDate, money, tierOf, type TierId } from '@/lib/domain';
import { useStore } from '@/lib/store';

// 데모용 예시 값. 실서비스에서는 빈 폼 + 매물 링크 자동 파싱(3단계 로드맵)
const initial = {
  url: 'https://www.realestate.com.au/property-unit-qld-woolloongabba-0000',
  address: '9/120 Logan Rd',
  suburb: 'Woolloongabba',
  rent: '595',
  date: addDays(3),
  time: '11:00',
  agent: 'Ray White Woolloongabba',
  tier: 'standard' as TierId,
  notes: '',
  consent: true,
};

export default function NewRequest() {
  const { create, showToast } = useStore();
  const [f, setF] = useState(initial);
  const [step, setStep] = useState<'form' | 'pay'>('form');
  const set = <K extends keyof typeof f>(k: K) => (v: (typeof f)[K]) => setF(p => ({ ...p, [k]: v }));
  const tier = tierOf(f.tier);
  const valid = !!(f.address && f.suburb && /^\d{4}-\d{2}-\d{2}$/.test(f.date) && /^\d{2}:\d{2}$/.test(f.time) && f.consent);

  function pay() {
    // TODO: Stripe PaymentSheet로 결제 후, 플랫폼이 금액을 보관(지급 보류)
    const id = create({ address: f.address, suburb: f.suburb, rent: Number(f.rent) || 0, date: f.date, time: f.time, agent: f.agent, tier: f.tier, notes: f.notes, url: f.url });
    showToast('결제 완료. 근처 Mate에게 알림을 보냈어요.');
    setF(initial);
    setStep('form');
    router.push(`/job/${id}`);
  }

  if (step === 'pay') {
    return (
      <Screen>
        <Pressable onPress={() => setStep('form')}><T v="muted" style={{ fontWeight: '600' }}>‹ 수정하기</T></Pressable>
        <T v="h2">결제 확인</T>
        <Card>
          <KV rows={[['매물', `${f.address}, ${f.suburb}`], ['일시', `${fmtDate(f.date)} ${f.time}`], ['서비스', `${tier.name} · ${tier.desc}`]]} />
          <Row between style={{ borderTopWidth: 1, borderTopColor: C.line, paddingTop: 12 }}>
            <T v="title">결제 금액</T>
            <T v="title">{money(tier.price)} <Text style={{ fontSize: 12, color: C.muted }}>GST 포함</Text></T>
          </Row>
        </Card>
        <Callout icon={ICONS.lock}>
          <T v="small" style={{ fontWeight: '700' }}>안심 결제</T>
          <T v="small">결제 금액은 Inspecmate가 보관하고, 리포트를 확인한 뒤에 Mate에게 지급돼요. Mate가 오지 않거나 인스펙션이 취소되면 전액 환불됩니다.</T>
        </Callout>
        <Button label={`${money(tier.price)} 결제하기 (데모)`} onPress={pay} />
      </Screen>
    );
  }

  return (
    <Screen>
      <T v="h2">새 인스펙션 의뢰</T>
      <T v="muted">예시 값이 채워져 있어요. 바꿔서 등록해보세요.</T>
      <Field label="매물 링크" hint="realestate.com.au, Domain 등 매물 페이지 주소" value={f.url} onChangeText={set('url')} autoCapitalize="none" keyboardType="url" />
      <Row style={{ alignItems: 'flex-start' }}>
        <Field label="주소" value={f.address} onChangeText={set('address')} />
        <Field label="Suburb" value={f.suburb} onChangeText={set('suburb')} />
      </Row>
      <Row style={{ alignItems: 'flex-start' }}>
        {/* TODO: 네이티브 날짜/시간 선택기로 교체 */}
        <Field label="날짜 (YYYY-MM-DD)" value={f.date} onChangeText={set('date')} />
        <Field label="시간 (HH:MM)" value={f.time} onChangeText={set('time')} />
      </Row>
      <Row style={{ alignItems: 'flex-start' }}>
        <Field label="주당 임대료 (A$)" value={f.rent} onChangeText={set('rent')} keyboardType="number-pad" />
        <Field label="중개사무소·담당자" value={f.agent} onChangeText={set('agent')} />
      </Row>

      <View style={{ gap: 8 }}>
        <T v="small" style={{ fontWeight: '600' }}>서비스 선택</T>
        {TIERS.map(t => {
          const on = f.tier === t.id;
          return (
            <Pressable key={t.id} onPress={() => set('tier')(t.id)} accessibilityState={{ selected: on }}
              style={{ borderWidth: 1.5, borderColor: on ? C.primary : C.line, backgroundColor: on ? C.tint : C.surface, borderRadius: 12, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Row><T v="body" style={{ fontWeight: '600' }}>{t.name}</T>{t.tag && <Pill label={t.tag} tone="blue" />}</Row>
                <T v="xs">{t.desc}</T>
              </View>
              <T v="title" style={{ fontSize: 17 }}>{money(t.price)}</T>
            </Pressable>
          );
        })}
      </View>

      <Field label="Mate에게 요청할 점" placeholder="예: 수압, 곰팡이, 대중교통 거리, 주차 확인 부탁드려요" value={f.notes} onChangeText={set('notes')} multiline />
      <Checkbox checked={f.consent} onChange={set('consent')} label="신청 링크를 받을 수 있도록, Mate가 중개인에게 내 이메일을 전달하는 데 동의합니다." />
      <Button label="다음: 결제 확인" disabled={!valid} onPress={() => setStep('pay')} />
    </Screen>
  );
}
