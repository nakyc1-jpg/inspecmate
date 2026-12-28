// 의뢰를 고친 뒤 Mate에게 다시 확인받기 (2026-12-28 YC)
// - 결제 전: 일정·주소·서비스·침실 수가 바뀌면 지원한 Mate가 "할 수 있어요" 또는 "지원 취소"를 눌러요.
//   답하기 전에는 의뢰인 화면에 "확인 기다리는 중"으로 나오고 고를 수 없어요.
// - 결제 뒤 일정 변경: 담당 Mate가 "갈 수 있어요"를 눌러야 바뀌어요.
//   "못 가요"면 의뢰인이 원래 일정으로 두거나 취소해요. 원래 인스펙션 24시간 전보다 먼저 요청했으면 전액 환불,
//   24시간 안에 요청했으면 보통 취소처럼 75% 환불·25% Mate (2026-12-28 YC).
import { useState } from 'react';
import { View } from 'react-native';

import { isLateReschedule, money, type Job } from '@/lib/domain';
import type { Key } from '@/lib/i18n';
import { useStore } from '@/lib/store';

import { Button, Callout, Card, ICONS, T } from './ui';

const when = (fmt: (s: string) => string, d: string, tm: string) => `${fmt(d)} ${tm}`;

/** Mate 일감 화면: 지원한 의뢰가 바뀌었을 때 */
export function MateReconfirm({ job }: { job: Job }) {
  const { meId, reconfirm, showToast, t, fmtDate, payoutOf } = useStore();
  const [busy, setBusy] = useState(false);
  const keys = job.reconfirm?.[meId];
  if (job.status !== 'open' || !keys?.length || !job.applicants.includes(meId)) return null;
  const what = keys.map(k => t(`rc.k.${k}` as Key)).join(' · ');
  async function answer(ok: boolean) {
    setBusy(true);
    const done = await reconfirm(job.id, ok);
    setBusy(false);
    if (done) showToast(t(ok ? 'rc.okToast' : 'rc.withdrawToast'));
  }
  return (
    <Card style={{ gap: 10, borderColor: '#E0A33A', borderWidth: 1.5 }}>
      <T v="title">{t('rc.mateTitle')}</T>
      <T v="small">{t('rc.mateBody', { what })}</T>
      <T v="small" style={{ fontWeight: '600' }}>
        {when(fmtDate, job.date, job.time)} · {job.address}, {job.suburb} · {money(payoutOf(job))}
      </T>
      <T v="xs">{t('rc.mateNote')}</T>
      <View style={{ gap: 8 }}>
        <Button label={t('rc.yes')} disabled={busy} onPress={() => answer(true)} />
        <Button kind="danger" label={t('rc.withdraw')} disabled={busy} onPress={() => answer(false)} />
      </View>
    </Card>
  );
}

/** Mate 일감 화면: 결제 뒤 의뢰인이 일정을 바꾸고 싶을 때 */
export function MateReschedule({ job }: { job: Job }) {
  const { meId, replyReschedule, showToast, t, fmtDate } = useStore();
  const [busy, setBusy] = useState(false);
  const r = job.resched;
  if (job.mateId !== meId || job.status !== 'assigned' || !r) return null;
  if (r.state === 'declined') return <Callout tone="amber" icon={ICONS.info}>{t('rs.mateDeclined', { when: when(fmtDate, job.date, job.time) })}</Callout>;
  async function answer(ok: boolean) {
    setBusy(true);
    const done = await replyReschedule(job.id, ok);
    setBusy(false);
    if (done) showToast(t(ok ? 'rs.okToast' : 'rs.noToast'));
  }
  return (
    <Card style={{ gap: 10, borderColor: '#E0A33A', borderWidth: 1.5 }}>
      <T v="title">{t('rs.mateTitle')}</T>
      <T v="small">{t('rs.mateBody', { from: when(fmtDate, job.date, job.time), to: when(fmtDate, r.date, r.time) })}</T>
      <View style={{ gap: 8 }}>
        <Button label={t('rs.yes')} disabled={busy} onPress={() => answer(true)} />
        <Button kind="ghost" label={t('rs.no')} disabled={busy} onPress={() => answer(false)} />
      </View>
    </Card>
  );
}

/** 의뢰인 의뢰 화면: 일정 변경 요청 상태 */
export function ClientReschedule({ job }: { job: Job }) {
  const { clearReschedule, cancelBooking, showToast, t, fmtDate } = useStore();
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const r = job.resched;
  if (!job.mine || job.status !== 'assigned' || !r) return null;
  const orig = when(fmtDate, job.date, job.time);
  const next = when(fmtDate, r.date, r.time);
  // 원래 인스펙션 24시간 안에 변경을 요청했으면 취소 때 75% 환불·25% Mate (보통 취소와 같게)
  const late = isLateReschedule(job);
  async function keep() {
    setBusy(true);
    const ok = await clearReschedule(job.id);
    setBusy(false);
    if (ok) showToast(t(r!.state === 'pending' ? 'rs.withdrawnToast' : 'rs.keptToast'));
  }
  async function refund() {
    setBusy(true);
    const reason = await cancelBooking(job.id, 'reschedule');
    setBusy(false);
    if (reason) showToast(t(late ? 'rs.refundToastLate' : 'rs.refundToast'));
  }
  if (r.state === 'pending') {
    return (
      <Card style={{ gap: 8 }}>
        <Callout tone="amber" icon={ICONS.clock}>{t('rs.pending', { from: orig, to: next })}</Callout>
        <Button small kind="ghost" label={t('rs.withdraw')} disabled={busy} onPress={keep} />
      </Card>
    );
  }
  return (
    <Card style={{ gap: 10, borderColor: '#E0A33A', borderWidth: 1.5 }}>
      <T v="title">{t('rs.declinedTitle')}</T>
      <T v="small">{t(late ? 'rs.declinedBodyLate' : 'rs.declinedBody', { from: orig, to: next })}</T>
      {confirming ? (
        <>
          <T v="small" style={{ fontWeight: '600' }}>{t(late ? 'rs.refundConfirmLate' : 'rs.refundConfirm')}</T>
          <Button kind="danger" label={t('rs.refundYes')} disabled={busy} onPress={refund} />
          <Button kind="ghost" label={t('cb.back')} disabled={busy} onPress={() => setConfirming(false)} />
        </>
      ) : (
        <>
          <Button label={t('rs.keep', { when: orig })} disabled={busy} onPress={keep} />
          <Button kind="danger" label={t(late ? 'rs.refundLate' : 'rs.refund')} disabled={busy} onPress={() => setConfirming(true)} />
        </>
      )}
    </Card>
  );
}

/** 의뢰인 지원자 카드: 아직 확인 안 한 Mate */
export function WaitingConfirm() {
  const { t } = useStore();
  return <Callout tone="amber" icon={ICONS.clock}>{t('rc.waiting')}</Callout>;
}
