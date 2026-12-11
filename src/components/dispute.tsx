// 문제 제기: 의뢰인 양식(카테고리 선택 → 내용 입력)과, 접수된 내용·처리 결과 보기
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Field } from '@/components/form';
import { Button, Callout, Card, ICONS, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { DISPUTE_CATEGORIES, hasCall, type DisputeCategory, type Job } from '@/lib/domain';
import type { Key } from '@/lib/i18n';
import { useStore } from '@/lib/store';

export const MIN_DISPUTE_CHARS = 10;

export function DisputeForm({ job, onClose }: { job: Job; onClose: () => void }) {
  const { t, dispute, showToast } = useStore();
  const [cat, setCat] = useState<DisputeCategory | null>(null);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  // 영상통화 항목은 영상통화가 있는 등급(Premium)에서만
  const cats = DISPUTE_CATEGORIES.filter(c => c !== 'no_call' || hasCall(job.tier));
  const ready = !!cat && details.trim().length >= MIN_DISPUTE_CHARS;

  return (
    <Card style={{ gap: 12 }}>
      <T v="title">{t('dispute.title')}</T>
      <T v="small" style={{ fontWeight: '600' }}>{t('dispute.step1')}</T>
      <View style={{ gap: 8 }} accessibilityRole="radiogroup">
        {cats.map(c => {
          const on = cat === c;
          return (
            <Pressable key={c} onPress={() => setCat(c)} accessibilityRole="radio" accessibilityState={{ checked: on }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1.5, borderColor: on ? C.primary : C.line, backgroundColor: on ? C.tint : C.surface, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14 }}>
              <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: on ? C.primary : C.line, alignItems: 'center', justifyContent: 'center' }}>
                {on && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.primary }} />}
              </View>
              <T v="body" style={{ flex: 1, fontWeight: on ? '600' : '400' }}>{t(`dispute.cat.${c}` as Key)}</T>
            </Pressable>
          );
        })}
      </View>

      {cat && (
        <>
          <T v="small" style={{ fontWeight: '600' }}>{t('dispute.step2')}</T>
          <Field placeholder={t(`dispute.ph.${cat}` as Key)} value={details} onChangeText={setDetails} multiline
            maxLength={2000} hint={t('dispute.hint')} style={{ minHeight: 120 }} />
        </>
      )}

      <Callout icon={ICONS.lock}>{t('dispute.holdNote')}</Callout>
      <Button kind="danger" label={busy ? t('loading') : t('dispute.submit')} disabled={!ready || busy} onPress={async () => {
        if (!cat) return;
        setBusy(true);
        const ok = await dispute(job.id, cat, details.trim());
        setBusy(false);
        if (ok) { showToast(t('dispute.sent')); onClose(); }
      }} />
      <Button kind="ghost" label={t('dispute.back')} onPress={onClose} />
    </Card>
  );
}

/** 접수된 문제 제기 내용과 결과. who: 의뢰인 화면이면 'client', Mate 화면이면 'mate' */
export function DisputeInfo({ job, who }: { job: Job; who: 'client' | 'mate' }) {
  const { t } = useStore();
  const d = job.dispute;
  const open = job.status === 'disputed';
  if (!d && !open) return null;

  const outcome = d?.status === 'released' ? t('dispute.released')
    : d?.status === 'refunded' ? t(who === 'mate' ? 'dispute.refundedMate' : 'dispute.refunded')
    : null;

  return (
    <>
      {open && (
        <Callout tone="amber">
          {who === 'mate' && <T v="small" style={{ fontWeight: '700' }}>{t('dispute.mateTitle')}</T>}
          <T v="small">{t(who === 'mate' ? 'dispute.mateNote' : 'dispute.reviewNote')}</T>
        </Callout>
      )}
      {outcome && (
        <Callout tone={d?.status === 'refunded' && who === 'mate' ? 'amber' : 'green'}>
          <T v="small" style={{ fontWeight: '700' }}>{outcome}</T>
          {!!d?.adminNote && <T v="small">{t('dispute.adminNote', { note: d.adminNote })}</T>}
        </Callout>
      )}
      {d && (
        <Card style={{ gap: 6 }}>
          <T v="sec">{who === 'mate' ? t('dispute.title') : t('dispute.yours')}</T>
          <T v="body" style={{ fontWeight: '600' }}>{t(`dispute.cat.${d.category}` as Key)}</T>
          {!!d.details && <T v="small">{d.details}</T>}
        </Card>
      )}
    </>
  );
}
