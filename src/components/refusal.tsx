// 중개인이 입장·촬영을 거부했을 때 (2026-12-25 YC)
// - Mate: 체크인한 뒤 "중개인이 거부했어요" 신고 (중개인 이름·회사·이유 필수)
// - 촬영만 거부: 사진·영상 없이 체크리스트와 메모로 리포트 → 승인되면 의뢰인 25% 환불, Mate 몫(결제 때 고정)도 25% 줄어요
// - 입장 거부: 리포트 없음 → 승인되면 의뢰인 전액 환불, Mate에게 서비스 가격의 50% (Inspecto 부담)
// - 환불·지급은 관리자가 승인한 뒤에만 (관리자 화면 > 중개인 거부 신고)
import { useState } from 'react';
import { View } from 'react-native';

import { Chip, Field } from '@/components/form';
import { Button, Callout, Card, ICONS, T } from '@/components/ui';
import { REFUSAL, money, payout, tierOf, type Job, type RefusalKind } from '@/lib/domain';
import { useStore } from '@/lib/store';

/** Mate가 받을 금액 (화면 안내용). 서버가 실제 금액을 정해요 */
export function refusalMateAmount(job: Job, kind: RefusalKind, rate?: number) {
  return kind === 'filming' ? +(payout(job, rate) * (1 - REFUSAL.FILMING_REFUND)).toFixed(2) : +(tierOf(job.tier).price * REFUSAL.ENTRY_MATE_SHARE).toFixed(2);
}

/** 담당 Mate 일감 화면: 신고 버튼·양식, 신고 뒤 진행 상태 */
export function MateRefusal({ job }: { job: Job }) {
  const { t, meId, reportRefusal, showToast, feeInfo } = useStore();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<RefusalKind | null>(null);
  const [agentName, setAgentName] = useState('');
  const [agency, setAgency] = useState(() => job.agent.split('·')[0].trim());
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  if (job.mateId !== meId) return null;

  const r = job.refusal;
  if (r) {
    const amount = money(r.mateCents != null ? r.mateCents / 100 : refusalMateAmount(job, r.kind, feeInfo.rate));
    if (r.status === 'rejected') return <Callout tone="amber" icon={ICONS.info}>{t('rf.mateRejected')}</Callout>;
    if (r.status === 'approved') return <Callout tone="green" icon={ICONS.check}>{t(r.kind === 'entry' ? 'rf.mateEntryOk' : 'rf.mateFilmingOk', { amount })}</Callout>;
    return <Callout icon={ICONS.clock}>{t(r.kind === 'entry' ? 'rf.matePendingEntry' : 'rf.matePendingFilming', { amount })}</Callout>;
  }
  if (job.status !== 'checked_in') return null;
  if (!open) return <Button kind="ghost" small label={t('rf.open')} onPress={() => setOpen(true)} />;

  const valid = !!kind && agentName.trim().length >= 2 && agency.trim().length >= 2 && reason.trim().length >= 5;
  const option = (k: RefusalKind) => (
    <View key={k} style={{ gap: 2 }}>
      <Chip label={t(k === 'entry' ? 'rf.entry' : 'rf.filming')} on={kind === k} onPress={() => setKind(k)} />
      <T v="xs">{t(k === 'entry' ? 'rf.entryRule' : 'rf.filmingRule', { amount: money(refusalMateAmount(job, k, feeInfo.rate)) })}</T>
    </View>
  );
  return (
    <Card>
      <T v="title">{t('rf.title')}</T>
      <T v="small">{t('rf.intro')}</T>
      <View style={{ gap: 10 }}>{(['filming', 'entry'] as RefusalKind[]).map(option)}</View>
      <Field label={t('rf.agentName')} placeholder={t('rf.agentNamePh')} value={agentName} onChangeText={setAgentName} autoCapitalize="words" />
      <Field label={t('rf.agency')} value={agency} onChangeText={setAgency} />
      <Field label={t('rf.reason')} placeholder={t('rf.reasonPh')} value={reason} onChangeText={setReason} multiline />
      <T v="xs">{t('rf.review')}</T>
      <Button label={busy ? t('loading') : t('rf.submit')} disabled={!valid || busy} onPress={async () => {
        setBusy(true);
        const ok = await reportRefusal(job.id, kind!, agentName.trim(), agency.trim(), reason.trim());
        setBusy(false);
        if (ok) { setOpen(false); showToast(t('rf.sent')); }
      }} />
      <Button kind="ghost" small label={t('rf.close')} onPress={() => setOpen(false)} />
    </Card>
  );
}

/** 의뢰인 의뢰 화면: Mate가 거부 신고를 했을 때 안내 */
export function ClientRefusal({ job }: { job: Job }) {
  const { t } = useStore();
  const r = job.refusal;
  if (!r || !job.mine) return null;
  const who = `${r.agentName} (${r.agency})`;
  if (r.status === 'rejected') return <Callout icon={ICONS.info}>{t('rf.clientRejected')}</Callout>;
  if (r.status === 'approved') {
    const amount = money((r.refundCents ?? 0) / 100);
    return <Callout tone="green" icon={ICONS.check}>{t(r.kind === 'entry' ? 'rf.clientEntryOk' : 'rf.clientFilmingOk', { amount })}</Callout>;
  }
  return (
    <Callout tone="amber" icon={ICONS.info}>
      {t(r.kind === 'entry' ? 'rf.clientPendingEntry' : job.report ? 'rf.clientPendingFilmingDone' : 'rf.clientPendingFilming', { who })}
    </Callout>
  );
}
