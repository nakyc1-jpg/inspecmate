// 관리자: 중개인 거부 신고 (2026-12-25 YC). Mate가 "중개인이 입장·촬영을 거부했어요"라고 신고한 건을 승인·거절해요.
// 승인해야 환불·지급돼요. 데이터는 supabase_agent_refusal.sql 의 admin_agent_refusals, 처리는 resolve-refusal 함수.
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Checkbox, Field } from '@/components/form';
import { Screen } from '@/components/screen';
import { Button, Callout, Card, ICONS, KV, Pill, Row, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { money } from '@/lib/domain';
import type { Key } from '@/lib/i18n';
import * as live from '@/lib/live';
import { useStore } from '@/lib/store';

const pad = (n: number) => String(n).padStart(2, '0');
const when = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** 주의 표시: 90일 안 반복, 같은 사람끼리 전에도 거래, 거부 신고가 처음이 아님 */
function warnings(r: live.AdminRefusal) {
  const w: { key: Key; n?: number }[] = [];
  if (r.kind === 'entry' && r.clientEntry90 > 0) w.push({ key: 'adminR.w.client90', n: r.clientEntry90 });
  if (r.kind === 'entry' && r.mateEntry90 > 0) w.push({ key: 'adminR.w.mate90', n: r.mateEntry90 });
  if (r.pairJobs > 0) w.push({ key: 'adminR.w.pair', n: r.pairJobs });
  if (r.clientRefusals > 0) w.push({ key: 'adminR.w.clientPrior', n: r.clientRefusals });
  if (r.mateRefusals > 0) w.push({ key: 'adminR.w.matePrior', n: r.mateRefusals });
  return w;
}

export default function AdminRefusals() {
  const { t, live: isLive, profile, showToast } = useStore();
  const [rows, setRows] = useState<live.AdminRefusal[] | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try { setRows(await live.adminRefusals()); }
    catch (e) {
      const msg = (e as Error).message;
      showToast(/admin_agent_refusals|schema cache|function/i.test(msg) ? t('rf.needSql') : t('error', { msg }));
    }
    finally { setLoading(false); }
  }, [showToast, t]);

  const isAdmin = isLive && !!profile?.is_admin;
  useEffect(() => { if (isAdmin) load(); }, [isAdmin, load]);

  if (!isAdmin) {
    return (
      <Screen back={t('me.title')}>
        <T v="h2">{t('adminR.title')}</T>
        <T v="muted">{t('admin.only')}</T>
      </Screen>
    );
  }
  const pending = (rows ?? []).filter(r => r.status === 'pending');
  const done = (rows ?? []).filter(r => r.status !== 'pending');
  return (
    <Screen back={t('me.title')}>
      <Row between>
        <T v="h2">{t('adminR.title')}</T>
        <Button small kind="ghost" label={t('admin.refresh')} onPress={load} disabled={loading} />
      </Row>
      <T v="muted">{t('adminR.intro')}</T>
      {loading && !rows && <ActivityIndicator color={C.primary} />}
      {rows && rows.length === 0 && <Callout>{t('adminR.empty')}</Callout>}
      {pending.map(r => <RefusalCard key={r.jobId} r={r} onDone={load} />)}
      {done.length > 0 && <T v="sec">{t('adminR.done')}</T>}
      {done.map(r => <RefusalCard key={r.jobId} r={r} onDone={load} />)}
    </Screen>
  );
}

function RefusalCard({ r, onDone }: { r: live.AdminRefusal; onDone: () => void }) {
  const { t, showToast } = useStore();
  const [note, setNote] = useState(r.adminNote);
  const [confirmed, setConfirmed] = useState(r.agentConfirmed);
  const [busy, setBusy] = useState(false);
  const w = warnings(r);
  const needConfirm = r.kind === 'entry' && (r.clientEntry90 > 0 || r.mateEntry90 > 0);
  const price = r.priceCents / 100;
  const preview = r.kind === 'entry'
    ? t('adminR.entryMoney', { refund: money((r.paidCents ?? r.priceCents) / 100), mate: money(price * 0.5) })
    : t('adminR.filmingMoney', { refund: money(((r.paidCents ?? r.priceCents) / 100) * 0.25) });

  async function act(action: 'approve' | 'reject' | 'retry_payout') {
    setBusy(true);
    try {
      const res = await live.resolveRefusal(r.jobId, action, note, confirmed);
      showToast(t(action === 'reject' ? 'adminR.rejected' : res.comp_status === 'failed' ? 'adminR.compFailed' : res.comp_status === 'pending' ? 'adminR.compPending' : 'adminR.approved'));
      onDone();
    } catch (e) {
      const msg = (e as Error).message;
      showToast(/AGENT_CONFIRM_REQUIRED/.test(msg) ? t('adminR.needConfirm') : t('error', { msg }));
    } finally { setBusy(false); }
  }

  return (
    <Card style={{ gap: 10 }}>
      <Row between>
        <Pill tone={r.kind === 'entry' ? 'red' : 'amber'} label={t(r.kind === 'entry' ? 'rf.entry' : 'rf.filming')} />
        <Pill tone={r.status === 'pending' ? 'blue' : r.status === 'approved' ? 'green' : 'grey'} label={t(`adminR.s.${r.status}` as Key)} />
      </Row>
      <T v="title">{r.address}</T>
      {w.length > 0 && (
        <Callout tone="amber" icon={ICONS.info}>
          <T v="small" style={{ fontWeight: '700' }}>{t('adminR.warn')}</T>
          {w.map(x => <T key={x.key} v="xs" style={{ color: C.fg }}>• {t(x.key, { n: x.n ?? 0 })}</T>)}
        </Callout>
      )}
      <KV rows={[
        [t('adminR.when'), `${r.date} ${r.time}`],
        [t('adminR.reported'), when(r.at)],
        [t('adminR.agent'), `${r.agentName} · ${r.agency}`],
        ...(r.listingAgent ? [[t('adminR.listingAgent'), r.listingAgent] as [string, string]] : []),
        [t('adminR.reason'), r.reason],
        [t('adminR.checkin'), r.checkinAt ? `${when(r.checkinAt)}${r.checkinDistanceM != null ? ` · ${r.checkinDistanceM} m` : ''}` : t('adminR.noCheckin')],
        [t('adminR.client'), `${r.requesterName} · ${r.requesterEmail}`],
        [t('adminR.mate'), `${r.mateName} · ${r.mateEmail}`],
        [t('adminR.paid'), `${money((r.paidCents ?? 0) / 100)}${r.coupon === 'credit' ? ` (${t('adminR.credit')})` : ''} · ${r.payStatus ?? '-'}`],
      ]} />
      {r.status === 'pending' ? (
        <View style={{ gap: 8 }}>
          <T v="small">{preview}</T>
          <Checkbox checked={confirmed} onChange={setConfirmed} label={t(needConfirm ? 'adminR.confirmNeeded' : 'adminR.confirm')} />
          <Field label={t('adminR.note')} value={note} onChangeText={setNote} multiline />
          <Button label={busy ? t('loading') : t('adminR.approve')} disabled={busy || (needConfirm && !confirmed)} onPress={() => act('approve')} />
          <Button kind="ghost" label={t('adminR.reject')} disabled={busy} onPress={() => act('reject')} />
        </View>
      ) : (
        <View style={{ gap: 6 }}>
          {r.status === 'approved' && (
            <T v="small">{t('adminR.result', { refund: money((r.refundCents ?? 0) / 100), mate: money((r.mateCents ?? 0) / 100) })}</T>
          )}
          {r.kind === 'entry' && r.status === 'approved' && r.compStatus !== 'paid' && (
            <>
              <Callout tone="amber" icon={ICONS.info}>{t(r.compStatus === 'pending' ? 'adminR.compPending' : 'adminR.compFailed')}{r.compError ? ` (${r.compError})` : ''}</Callout>
              <Button small label={t('adminR.retry')} disabled={busy} onPress={() => act('retry_payout')} />
            </>
          )}
          {r.agentConfirmed && <T v="xs">✓ {t('adminR.confirmedDone')}</T>}
          {!!r.adminNote && <T v="xs">{r.adminNote}</T>}
        </View>
      )}
    </Card>
  );
}
