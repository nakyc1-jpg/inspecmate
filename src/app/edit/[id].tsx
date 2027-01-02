// 의뢰인: 등록한 의뢰 고치기
// - Mate 선택 전(open): 모든 칸
// - 결제 뒤 점검 전(assigned): 주소·서비스·침실 수는 잠금 (금액·매물이 바뀌므로 → 취소 후 새로 신청)
// 저장하면 서버(update_job)가 담당 Mate 또는 지원한 Mate들에게 알림을 보내요.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AddressField } from '@/components/address-field';
import { Field } from '@/components/form';
import { LangPicker, OccupantsPicker, PriorityPicker, PropertyFields, TierPicker } from '@/components/request-fields';
import { DateField, TimeField } from '@/components/date-field';
import { Screen } from '@/components/screen';
import { C } from '@/constants/theme';
import { SuburbField } from '@/components/suburb-field';
import { Button, Callout, Card, ICONS, KV, T } from '@/components/ui';
import { allowsPriorities } from '@/lib/checklist';
import { canEdit, jobPrice, money, type Job, type SpokenId } from '@/lib/domain';
import type { Key } from '@/lib/i18n';
import type { JobEdit } from '@/lib/live';
import { missingUnit } from '@/lib/address';
import { useJob, useStore } from '@/lib/store';
import { matchSuburb } from '@/lib/suburbs';

/** 예전 의뢰(우편번호 없음)는 Suburb 글자로 목록에서 찾아 맞춰요 */
const suburbOf = (j: Job) => {
  if (j.postcode) return { suburb: j.suburb, postcode: j.postcode };
  const m = matchSuburb(j.suburb);
  return m ? { suburb: m.name, postcode: m.postcode } : { suburb: j.suburb, postcode: '' };
};
const formOf = (j: Job) => ({
  address: j.address, ...suburbOf(j), rent: j.rent ? String(j.rent) : '', date: j.date, time: j.time, agent: j.agent,
  tier: j.tier, notes: j.notes, propertyType: j.propertyType ?? '', bedrooms: j.bedrooms ?? 1, bathrooms: j.bathrooms ?? 1,
  parking: j.parking ?? 1, priorities: j.priorities ?? [], prefLangs: j.prefLangs ?? ([] as SpokenId[]),
  adults: j.adults ?? 0, children: j.children ?? 0,
});

export default function EditRequest() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const job = useJob(id);
  const { t } = useStore();
  if (!job || !job.mine) return <Screen back={t('back.myRequests')}><T v="muted">{t('job.notFound')}</T></Screen>;
  return <EditForm job={job} />;
}

function EditForm({ job }: { job: Job }) {
  const { update, showToast, t } = useStore();
  const [f, setF] = useState(() => formOf(job));
  const [busy, setBusy] = useState(false);
  const paid = !!job.paid || job.status === 'assigned';
  const set = <K extends keyof typeof f>(k: K) => (v: (typeof f)[K]) => setF(p => ({ ...p, [k]: v }));

  if (!canEdit(job)) {
    return (
      <Screen back={t('back.myRequests')}>
        <T v="h2">{t('edit.title')}</T>
        <Callout tone="amber" icon={ICONS.lock}>{t('edit.locked')}</Callout>
      </Screen>
    );
  }

  // Suburb를 바꿨으면 목록에서 골라야 해요 (안 바꾼 예전 의뢰는 그대로 저장 가능)
  const suburbOk = /^\d{4}$/.test(f.postcode) || (f.suburb.trim() === job.suburb && !job.postcode);
  const valid = !!(f.address.trim() && f.suburb.trim() && suburbOk && /^\d{4}-\d{2}-\d{2}$/.test(f.date) && /^\d{2}:\d{2}$/.test(f.time)
    && (!!f.propertyType || !job.propertyType)); // 예전 의뢰(매물 유형 없음)도 고칠 수 있게

  /** 처음 값과 달라진 칸만 보내요 */
  function changes(): JobEdit {
    const o = formOf(job);
    const e: JobEdit = {};
    const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
    if (!paid && f.address.trim() !== o.address) e.address = f.address.trim();
    if (!paid && f.suburb.trim() !== o.suburb) e.suburb = f.suburb.trim();
    if (!paid && f.tier !== o.tier) e.tier = f.tier;
    if (!paid && f.bedrooms !== o.bedrooms) e.bedrooms = f.bedrooms;
    if (f.rent !== o.rent) e.rent = Number(f.rent) || 0;
    if (f.date !== o.date) e.date = f.date;
    if (f.time !== o.time) e.time = f.time;
    if (f.agent !== o.agent) e.agent = f.agent;
    if (f.notes !== o.notes) e.notes = f.notes;
    if (f.propertyType !== o.propertyType) e.propertyType = f.propertyType;
    if (f.bathrooms !== o.bathrooms) e.bathrooms = f.bathrooms;
    if (f.parking !== o.parking) e.parking = f.parking;
    const prios = allowsPriorities(f.tier) ? f.priorities : [];
    if (!same(prios, allowsPriorities(o.tier) ? o.priorities : [])) e.priorities = prios;
    if (!same(f.prefLangs, o.prefLangs)) e.prefLangs = f.prefLangs;
    if (f.adults !== o.adults) e.adults = f.adults;
    if (f.children !== o.children) e.children = f.children;
    // 우편번호: Suburb를 바꿨거나, 다른 걸 고치면서 예전 의뢰에 우편번호를 채울 수 있을 때
    if (!paid && Object.keys(e).length && f.postcode && f.postcode !== (job.postcode ?? '')) { e.postcode = f.postcode; if (f.suburb.trim() !== job.suburb) e.suburb = f.suburb.trim(); }
    return e;
  }

  async function save() {
    const e = changes();
    if (Object.keys(e).length === 0) { showToast(t('edit.nothing')); return; }
    setBusy(true);
    const ok = await update(job.id, e);
    setBusy(false);
    if (!ok) return;
    // 결제 뒤 일정 변경은 담당 Mate가 확인해야 바뀌어요. 결제 전 중요한 변경은 지원자에게 다시 물어요 (2026-12-28 YC)
    const key = !!(e.date || e.time || e.address || e.suburb || e.tier || e.bedrooms !== undefined);
    showToast(t(paid && (e.date || e.time) ? 'rs.sentToast' : !paid && key && job.applicants.length ? 'rc.sentToast' : paid ? 'edit.savedNotified' : 'edit.saved'));
    if (router.canGoBack()) router.back(); else router.replace(`/job/${job.id}`);
  }

  return (
    <Screen back={t('back.myRequests')}>
      <T v="h2">{t('edit.title')}</T>
      <Callout icon={paid ? ICONS.lock : ICONS.people}>{t(paid ? 'edit.paidNote' : 'edit.openNote')}</Callout>

      {!paid && !!job.authority && (f.address.trim() !== job.address || f.suburb.trim() !== suburbOf(job).suburb) && (
        <Callout tone="amber" icon={ICONS.info}>{t('edit.authorityReset')}</Callout>
      )}
      {paid ? (
        <Card>
          <KV rows={[
            [t('new.address'), `${job.address}, ${job.suburb}`],
            [t('job.service'), `${t(`tier.${job.tier}` as Key)} · ${money(jobPrice(job))}`],
          ]} />
        </Card>
      ) : (
        <View style={{ gap: 14 }}>
          <AddressField label={t('new.address')} value={f.address} suburb={f.postcode ? f.suburb : undefined} onChangeText={set('address')} placeholder={t('new.addressPh')}
            onPick={p => {
              const m = matchSuburb(p.suburb, p.postcode);
              setF(prev => ({ ...prev, address: p.address, ...(m ? { suburb: m.name, postcode: m.postcode } : {}) }));
            }} />
          {missingUnit(f.address, f.propertyType) && <T v="xs" style={{ color: C.amber, marginTop: -8 }}>{t('addr.unitHint')}</T>}
          <SuburbField suburb={f.suburb} postcode={f.postcode} onChange={v => setF(p => ({ ...p, ...v }))} />
        </View>
      )}
      <View style={{ gap: 6 }}>
        <T v="small" style={{ fontWeight: '600' }}>{t('new.date')}</T>
        <DateField value={f.date} onChange={set('date')} min="today" />
      </View>
      <View style={{ gap: 6 }}>
        <T v="small" style={{ fontWeight: '600' }}>{t('new.time')}</T>
        <TimeField value={f.time} onChange={set('time')} />
      </View>
      <View><Field label={t('new.agent')} value={f.agent} onChangeText={set('agent')} placeholder={t('new.agentPh')} /></View>

      <PropertyFields propertyType={f.propertyType} bedrooms={f.bedrooms} bathrooms={f.bathrooms} parking={f.parking} lockBeds={paid}
        onChange={p => setF(x => ({ ...x, ...p }))} />
      <OccupantsPicker adults={f.adults} children={f.children} onChange={p => setF(x => ({ ...x, ...p }))} />
      {!paid && <TierPicker tier={f.tier} bedrooms={f.bedrooms} onChange={set('tier')} />}
      <PriorityPicker tier={f.tier} value={f.priorities} onChange={set('priorities')} onUpgrade={paid ? undefined : () => set('tier')('standard')} />
      <LangPicker value={f.prefLangs} onChange={set('prefLangs')} />
      <Field label={t('new.notes')} hint={t('new.notesHint')} placeholder={t('new.notesPh')} value={f.notes} onChangeText={set('notes')} multiline />

      <View style={{ gap: 8 }}>
        <Button label={busy ? t('loading') : t('edit.save')} disabled={!valid || busy} onPress={save} />
        <Button kind="ghost" label={t('edit.cancel')} onPress={() => (router.canGoBack() ? router.back() : router.replace(`/job/${job.id}`))} />
      </View>
    </Screen>
  );
}
