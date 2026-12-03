import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Checkbox, Field } from '@/components/form';
import { Screen } from '@/components/screen';
import { Button, Callout, ICONS, Pill, Row, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { TIERS, addDays, money, type TierId } from '@/lib/domain';
import type { Key } from '@/lib/i18n';
import { useStore } from '@/lib/store';

// 데모용 예시 값. 실서비스에서는 빈 폼 + 매물 링크 자동 파싱(3단계 로드맵)
const initial = () => ({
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
});

// 실서비스 모드: 빈 폼 (날짜는 3일 뒤 기본값)
const empty = () => ({ url: '', address: '', suburb: '', rent: '', date: addDays(3), time: '11:00', agent: '', tier: 'standard' as TierId, notes: '', consent: false });

/** 의뢰 등록. 결제는 의뢰인이 Mate를 선택할 때 합니다. */
export default function NewRequest() {
  const { live, create, showToast, t } = useStore();
  const [f, setF] = useState(live ? empty : initial);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof typeof f>(k: K) => (v: (typeof f)[K]) => setF(p => ({ ...p, [k]: v }));
  const valid = !!(f.address && f.suburb && /^\d{4}-\d{2}-\d{2}$/.test(f.date) && /^\d{2}:\d{2}$/.test(f.time) && f.consent);

  async function submit() {
    setBusy(true);
    const id = await create({ address: f.address, suburb: f.suburb, rent: Number(f.rent) || 0, date: f.date, time: f.time, agent: f.agent, tier: f.tier, notes: f.notes, url: f.url });
    setBusy(false);
    if (!id) return;
    showToast(t('new.posted'));
    setF(live ? empty() : initial());
    router.push(`/job/${id}`);
  }

  return (
    <Screen>
      <T v="h2">{t('new.title')}</T>
      {!live && <T v="muted">{t('new.prefilled')}</T>}
      <Field label={t('new.url')} hint={t('new.urlHint')} value={f.url} onChangeText={set('url')} autoCapitalize="none" keyboardType="url" />
      <Row style={{ alignItems: 'flex-start' }}>
        <Field label={t('new.address')} value={f.address} onChangeText={set('address')} />
        <Field label={t('new.suburb')} value={f.suburb} onChangeText={set('suburb')} />
      </Row>
      <Row style={{ alignItems: 'flex-start' }}>
        {/* TODO: 네이티브 날짜/시간 선택기로 교체 */}
        <Field label={t('new.date')} value={f.date} onChangeText={set('date')} />
        <Field label={t('new.time')} value={f.time} onChangeText={set('time')} />
      </Row>
      <Row style={{ alignItems: 'flex-start' }}>
        <Field label={t('new.rent')} value={f.rent} onChangeText={set('rent')} keyboardType="number-pad" />
        <Field label={t('new.agent')} value={f.agent} onChangeText={set('agent')} />
      </Row>

      <View style={{ gap: 8 }}>
        <T v="small" style={{ fontWeight: '600' }}>{t('new.tier')}</T>
        {TIERS.map(tier => {
          const on = f.tier === tier.id;
          return (
            <Pressable key={tier.id} onPress={() => set('tier')(tier.id)} accessibilityState={{ selected: on }}
              style={{ borderWidth: 1.5, borderColor: on ? C.primary : C.line, backgroundColor: on ? C.tint : C.surface, borderRadius: 12, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Row><T v="body" style={{ fontWeight: '600' }}>{t(`tier.${tier.id}` as Key)}</T>{tier.popular && <Pill label={t('tier.tag')} tone="blue" />}</Row>
                <T v="xs">{t(`tier.${tier.id}.desc` as Key)}</T>
              </View>
              <T v="title" style={{ fontSize: 17 }}>{money(tier.price)}</T>
            </Pressable>
          );
        })}
      </View>

      <Field label={t('new.notes')} placeholder={t('new.notesPh')} value={f.notes} onChangeText={set('notes')} multiline />
      <Checkbox checked={f.consent} onChange={set('consent')} label={t('new.consent')} />
      <Callout icon={ICONS.lock}>{t('new.payLater')}</Callout>
      <Button label={t('new.submit')} disabled={!valid || busy} onPress={submit} />
    </Screen>
  );
}
