// 관리자: 의뢰인의 문제 제기 목록 + 처리 (Mate에게 지급 / 의뢰인에게 전액 환불)
// 관리자만 열 수 있어요 (profiles.is_admin). 처리는 서버 함수 resolve-dispute가 합니다.
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Field } from '@/components/form';
import { Screen } from '@/components/screen';
import { Button, Card, KV, Pill, Row, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { Thumbs, whenLocal } from '@/components/dispute';
import { DISPUTE_OPEN, money } from '@/lib/domain';
import type { Key } from '@/lib/i18n';
import * as live from '@/lib/live';
import { useStore } from '@/lib/store';

const pad = (n: number) => String(n).padStart(2, '0');
const when = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const meters = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)}km` : `${Math.round(m)}m`);

export default function AdminDisputes() {
  const { t, live: isLive, profile, showToast } = useStore();
  const [rows, setRows] = useState<live.AdminDispute[] | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try { setRows(await live.adminDisputes()); }
    catch (e) { showToast(t('error', { msg: (e as Error).message })); }
    finally { setLoading(false); }
  }, [showToast, t]);

  const isAdmin = isLive && !!profile?.is_admin;
  useEffect(() => { if (isAdmin) load(); }, [isAdmin, load]);

  if (!isAdmin) {
    return (
      <Screen back={t('me.title')}>
        <T v="h2">{t('adminD.title')}</T>
        <T v="muted">{t('admin.only')}</T>
      </Screen>
    );
  }

  const openCount = rows?.filter(r => DISPUTE_OPEN.includes(r.status)).length ?? 0;
  return (
    <Screen back={t('me.title')}>
      <Row between>
        <T v="h2">{t('adminD.title')}</T>
        <Button small kind="ghost" label={t('admin.refresh')} onPress={load} disabled={loading} />
      </Row>
      <T v="muted">{t('adminD.intro')}</T>
      {loading && !rows && <ActivityIndicator color={C.primary} />}
      {rows && rows.length === 0 && <T v="muted" style={{ textAlign: 'center' }}>{t('adminD.empty')}</T>}
      {rows && rows.length > 0 && <T v="xs">{t('adminD.openCount', { n: openCount })}</T>}
      {rows?.map(d => <DisputeCard key={d.id} d={d} onDone={load} />)}
    </Screen>
  );
}

type Act = 'fix' | 'release' | 'p25' | 'p50' | 'refund';

function DisputeCard({ d, onDone }: { d: live.AdminDispute; onDone: () => void }) {
  const { t, fmtDate, lang, showToast } = useStore();
  const [note, setNote] = useState('');
  const [armed, setArmed] = useState<Act | null>(null); // 실수 방지: 두 번 눌러야 실행
  const [busy, setBusy] = useState(false);
  const open = DISPUTE_OPEN.includes(d.status);

  async function act(a: Act) {
    if (armed !== a) { setArmed(a); return; }
    setBusy(true);
    try {
      if (a === 'fix') {
        await live.requestDisputeFix(d.jobId, note.trim() || t('adminD.fixDefault'));
        showToast(t('adminD.fixReqToast'));
      } else if (a === 'p25' || a === 'p50') {
        const pct = a === 'p25' ? 25 : 50;
        await live.resolveDispute(d.jobId, 'partial', note.trim(), pct);
        showToast(t('adminD.partialToast', { pct }));
      } else {
        await live.resolveDispute(d.jobId, a, note.trim());
        showToast(t(a === 'release' ? 'adminD.releasedToast' : 'adminD.refundedToast'));
      }
      setNote('');
      onDone();
    } catch (e) {
      showToast(t('error', { msg: (e as Error).message }));
    } finally { setBusy(false); setArmed(null); }
  }
  const btn = (a: Act, label: string, kind: 'primary' | 'ghost' | 'danger') => (
    <Button small kind={kind} label={armed === a ? t('adminD.again') : label} disabled={busy} onPress={() => act(a)} />
  );

  const tone = d.status === 'fix_submitted' ? 'amber' : open ? 'red' : d.status === 'released' ? 'green' : 'grey';
  const paid = d.coupon === 'credit' ? t('adminD.credit') : d.paidCents != null ? money(d.paidCents / 100) : '—';
  return (
    <Card style={{ gap: 10 }}>
      <Row between>
        <T v="title" numberOfLines={2} style={{ flex: 1 }}>{d.address}</T>
        <Pill tone={tone} label={t(`adminD.status.${d.status}` as Key)} />
      </Row>
      <T v="xs">{t('adminD.submitted', { at: when(d.at) })}{d.resolvedAt ? ` · ${t('adminD.resolved', { at: when(d.resolvedAt) })}` : ''}</T>

      <View style={{ backgroundColor: C.tint, borderRadius: 10, padding: 12, gap: 4 }}>
        <T v="body" style={{ fontWeight: '700' }}>{t(`dispute.cat.${d.category}` as Key)}</T>
        <T v="body">{d.details || '—'}</T>
      </View>

      <KV rows={[
        [t('adminD.client'), `${d.requesterName || '—'} · ${d.requesterEmail}`],
        [t('adminD.mate'), `${d.mateName || '—'} · ${d.mateEmail}`],
        [t('adminD.when'), `${fmtDate(d.date)} ${d.time} · ${t(`tier.${d.tier}` as Key)}`],
        [t('adminD.payment'), `${paid}${d.paymentStatus ? ` (${d.paymentStatus})` : ''}`],
        [t('adminD.checkin'), d.checkinAt
          ? t('adminD.checkinVal', { at: when(d.checkinAt), m: d.checkinDistanceM != null ? meters(d.checkinDistanceM) : '?' })
          : t('adminD.noCheckin')],
        ...(d.reportAt ? [[t('adminD.report'), t('adminD.reportVal', { at: when(d.reportAt), n: d.photoCount, video: d.hasVideo ? t('adminD.video') : '' })] as [string, string]] : []),
      ]} />
      {!!d.reportSummary && <T v="small"><T v="small" style={{ fontWeight: '600' }}>{t('adminD.summary')}: </T>{d.reportSummary}</T>}

      {!!d.fixRequest && <T v="small" style={{ color: C.muted }}>{t('adminD.fixAsked', { msg: d.fixRequest, due: d.fixDueAt ? whenLocal(d.fixDueAt, lang) : '—' })}</T>}
      {(d.fixNote || d.fixPhotos.length > 0) ? (
        <View style={{ borderWidth: 1, borderColor: C.line, borderRadius: 10, padding: 12, gap: 6 }}>
          <T v="small" style={{ fontWeight: '700' }}>{t('dispute.fixAdded')}{d.fixAt ? ` · ${when(d.fixAt)}` : ''}</T>
          {!!d.fixNote && <T v="body">{d.fixNote}</T>}
          {d.fixPhotos.length > 0 && <Thumbs uris={d.fixPhotos} />}
        </View>
      ) : d.status === 'fix_requested' ? <T v="xs">{t('adminD.fixNone')}</T> : null}
      {d.refundPct != null && d.refundPct > 0 && <T v="small">{t('adminD.outcome', { pct: d.refundPct, amount: money((d.refundCents ?? 0) / 100) })}</T>}

      {open ? (
        <>
          <T v="xs">{t('adminD.guide')}</T>
          <Field label={t('adminD.note')} placeholder={t('adminD.notePh')} value={note} onChangeText={setNote} multiline />
          {d.status !== 'fix_requested' && btn('fix', t('adminD.fixReq'), 'ghost')}
          {d.status !== 'fix_requested' && <T v="xs">{t('adminD.fixReqHint')}</T>}
          {btn('release', t('adminD.release'), 'primary')}
          {btn('p25', t('adminD.partial25'), 'ghost')}
          {btn('p50', t('adminD.partial50'), 'ghost')}
          {btn('refund', t('adminD.refundFull'), 'danger')}
        </>
      ) : (!!d.adminNote && <T v="small" style={{ color: C.muted }}>{t('dispute.adminNote', { note: d.adminNote })}</T>)}
    </Card>
  );
}
