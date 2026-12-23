// 예약(결제) 뒤 취소 (2026-12-23 YC). 서버 함수 cancel-booking이 환불까지 처리해요.
// - 의뢰인: 24시간 전 취소 = 전액 환불, 24시간 안 = 75% 환불 + 25% Mate 보상
// - 의뢰인: 시작 1시간 뒤에도 Mate 체크인이 없으면 "Mate가 오지 않았어요" = 전액 환불
// - Mate: 체크인 전 취소 = 의뢰인 전액 환불
import { useState } from 'react';
import { View } from 'react-native';

import { canReportNoShow, isLateCancel, type Job } from '@/lib/domain';
import type { Key } from '@/lib/i18n';
import { useStore } from '@/lib/store';

import { Button, Callout, Card, ICONS, T } from './ui';

type Kind = 'client' | 'mate' | 'no_show';

function Confirm({ note, confirmLabel, onConfirm, onBack, busy }: { note: string; confirmLabel: string; onConfirm: () => void; onBack: () => void; busy: boolean }) {
  const { t } = useStore();
  return (
    <Card style={{ gap: 10 }}>
      <T v="small">{note}</T>
      <Button kind="danger" label={confirmLabel} onPress={onConfirm} disabled={busy} />
      <Button kind="ghost" label={t('cb.back')} onPress={onBack} disabled={busy} />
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
  const go = async (kind: Kind) => {
    setBusy(true);
    const r = await cancelBooking(job.id, kind);
    setBusy(false);
    if (r) { setOpen(null); showToast(t('cb.done')); }
  };
  if (open === 'client') {
    return <Confirm note={t(isLateCancel(job) ? 'cb.lateNote' : 'cb.fullNote')} confirmLabel={t('cb.confirm')} busy={busy} onConfirm={() => go('client')} onBack={() => setOpen(null)} />;
  }
  if (open === 'no_show') {
    return <Confirm note={t('cb.noShowNote')} confirmLabel={t('cb.noShowConfirm')} busy={busy} onConfirm={() => go('no_show')} onBack={() => setOpen(null)} />;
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
    <Confirm note={t('cb.mateNote')} confirmLabel={t('cb.confirm')} busy={busy} onBack={() => setOpen(false)}
      onConfirm={async () => { setBusy(true); const r = await cancelBooking(job.id, 'mate'); setBusy(false); if (r) { setOpen(false); showToast(t('cb.done')); } }} />
  );
}

/** 취소된 예약: 누가 왜 취소했는지 */
export function CancelledNote({ job }: { job: Job }) {
  const { t } = useStore();
  if (job.status !== 'cancelled' || !job.cancelReason) return null;
  return <Callout tone="amber" icon={ICONS.info}>{t(`cb.r.${job.cancelReason}` as Key)}</Callout>;
}
