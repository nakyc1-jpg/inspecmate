// 예약(결제) 뒤 취소 (2026-12-23 YC). 서버 함수 cancel-booking이 환불까지 처리해요.
// - 의뢰인: 24시간 전 취소 = 전액 환불, 24시간 안 = 75% 환불 + Mate 보상(남은 25%에서 등급 수수료를 뗀 금액)
// - 의뢰인: 시작 1시간 뒤에도 Mate 체크인이 없으면 "Mate가 오지 않았어요" = 전액 환불
// - Mate: 체크인 전 취소 = 의뢰인 전액 환불
import { useState } from 'react';
import { View } from 'react-native';

import { CANCEL_NOTE_MAX, CLIENT_CANCEL_WHY, MATE_CANCEL_WHY, canReportNoShow, isLateCancel, type Job } from '@/lib/domain';
import type { Key } from '@/lib/i18n';
import { useStore } from '@/lib/store';

import { Chip, Field } from './form';
import { Button, Callout, Card, ICONS, T } from './ui';

type Kind = 'client' | 'mate' | 'no_show';
export type WhyList = readonly string[];

/** 취소 확인 카드. whys가 있으면 이유를 하나 골라야 '취소할게요'를 누를 수 있어요 (2026-12-23 YC) */
export function CancelConfirm({ note, confirmLabel, onConfirm, onBack, busy, whys, backLabel }: {
  note?: string; confirmLabel: string; onConfirm: (why?: string, text?: string) => void; onBack: () => void; busy: boolean;
  whys?: WhyList; backLabel?: string;
}) {
  const { t } = useStore();
  const [why, setWhy] = useState<string | null>(null);
  const [text, setText] = useState('');
  const need = !!whys?.length;
  return (
    <Card style={{ gap: 10 }}>
      {need && (
        <>
          <T v="title">{t('cbw.q')}</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {whys!.map(w => <Chip key={w} label={t(`cbw.${w}` as Key)} on={why === w} onPress={() => setWhy(why === w ? null : w)} />)}
          </View>
          <Field value={text} onChangeText={v => setText(v.slice(0, CANCEL_NOTE_MAX))} multiline
            placeholder={t(why === 'other' ? 'cbw.notePhOther' : 'cbw.notePh')} />
        </>
      )}
      {!!note && <T v="small">{note}</T>}
      <Button kind="danger" label={confirmLabel} disabled={busy || (need && !why)}
        onPress={() => onConfirm(why ?? undefined, text.trim() || undefined)} />
      {need && !why && <T v="xs" style={{ textAlign: 'center' }}>{t('cbw.pick')}</T>}
      <Button kind="ghost" label={backLabel ?? t('cb.back')} onPress={onBack} disabled={busy} />
    </Card>
  );
}

/** 의뢰인 화면: 예약 취소 + 노쇼 신고 */
export function ClientCancel({ job }: { job: Job }) {
  const { t, cancelBooking, showToast } = useStore();
  const [open, setOpen] = useState<Kind | null>(null);
  const [busy, setBusy] = useState(false);
  if (job.status !== 'assigned') return null;
  const noShow = canReportNoShow(job);
  const go = async (kind: Kind, why?: string, note?: string) => {
    setBusy(true);
    const r = await cancelBooking(job.id, kind, why, note);
    setBusy(false);
    if (r) { setOpen(null); showToast(t('cb.done')); }
  };
  if (open === 'client') {
    return <CancelConfirm whys={CLIENT_CANCEL_WHY.filter(w => w !== 'no_mate')} note={t(isLateCancel(job) ? 'cb.lateNote' : 'cb.fullNote')} confirmLabel={t('cb.confirm')} busy={busy}
      onConfirm={(why, note) => go('client', why, note)} onBack={() => setOpen(null)} />;
  }
  if (open === 'no_show') {
    return <CancelConfirm note={t('cb.noShowNote')} confirmLabel={t('cb.noShowConfirm')} busy={busy} onConfirm={() => go('no_show')} onBack={() => setOpen(null)} />;
  }
  return (
    <View style={{ gap: 8 }}>
      {noShow && <Button kind="danger" label={t('cb.noShow')} onPress={() => setOpen('no_show')} />}
      <Button kind="ghost" label={t('cb.cancel')} onPress={() => setOpen('client')} />
    </View>
  );
}

/** Mate 화면: 체크인 전 일감 취소 */
export function MateCancel({ job }: { job: Job }) {
  const { t, cancelBooking, showToast } = useStore();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  if (job.status !== 'assigned') return null;
  if (!open) return <Button kind="ghost" label={t('cb.mateCancel')} onPress={() => setOpen(true)} />;
  return (
    <CancelConfirm whys={MATE_CANCEL_WHY} note={t('cb.mateNote')} confirmLabel={t('cb.confirm')} busy={busy} onBack={() => setOpen(false)}
      onConfirm={async (why, note) => { setBusy(true); const r = await cancelBooking(job.id, 'mate', why, note); setBusy(false); if (r) { setOpen(false); showToast(t('cb.done')); } }} />
  );
}

/** 모집 중(결제 전) 의뢰 취소: 이유 고르기 → 취소 */
export function OpenCancel({ job }: { job: Job }) {
  const { t, cancel, showToast } = useStore();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  if (job.status !== 'open') return null;
  if (!open) return <Button kind="danger" label={t('job.cancel')} onPress={() => setOpen(true)} />;
  return (
    <CancelConfirm whys={CLIENT_CANCEL_WHY} confirmLabel={t('cb.confirmOpen')} backLabel={t('cb.backOpen')} busy={busy}
      onBack={() => setOpen(false)}
      onConfirm={async (why, note) => { setBusy(true); const ok = await cancel(job.id, why, note); setBusy(false); if (ok) { setOpen(false); showToast(t('job.cancelled')); } }} />
  );
}

/** 취소된 예약: 누가 왜 취소했는지 */
export function CancelledNote({ job }: { job: Job }) {
  const { t } = useStore();
  if (job.status !== 'cancelled' || !job.cancelReason) return null;
  return <Callout tone="amber" icon={ICONS.info}>{t(`cb.r.${job.cancelReason}` as Key)}</Callout>;
}
