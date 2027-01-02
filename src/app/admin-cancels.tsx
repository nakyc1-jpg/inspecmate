// 관리자: 취소 내역 (2026-12-23 YC). 누가, 왜 취소했고 환불은 어떻게 됐는지 봐요.
// 관리자만 열 수 있어요 (profiles.is_admin). 데이터는 supabase_cancel_reasons.sql 의 admin_cancellations 함수가 줘요.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Chip, Field } from '@/components/form';
import { Screen } from '@/components/screen';
import { Button, Card, KV, Pill, Row, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { money } from '@/lib/domain';
import { LATE_CANCEL_REFUND_PCT } from '@/lib/legal';
import type { Key, TFn } from '@/lib/i18n';
import * as live from '@/lib/live';
import { useStore } from '@/lib/store';

type Filter = 'all' | 'client' | 'mate';
const WHO = ['client_open', 'client', 'client_late', 'mate', 'no_show'] as const;
const isMateSide = (r: string) => r === 'mate' || r === 'no_show';

function whyLabel(why: string | null, t: TFn) {
  return why ? t(`cbw.${why}` as Key) : t('adminC.noWhy');
}

export default function AdminCancels() {
  const { t, live: isLive, profile, showToast } = useStore();
  const [rows, setRows] = useState<live.AdminCancel[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');

  const load = useCallback(async () => {
    setLoading(true);
    try { setRows(await live.adminCancellations(90)); }
    catch (e) {
      const msg = (e as Error).message;
      showToast(/admin_cancellations|schema cache|function/i.test(msg) ? t('adminC.needSql') : t('error', { msg }));
    }
    finally { setLoading(false); }
  }, [showToast, t]);

  const isAdmin = isLive && !!profile?.is_admin;
  useEffect(() => { if (isAdmin) load(); }, [isAdmin, load]);

  const shown = useMemo(() => (rows ?? []).filter(r =>
    filter === 'all' ? true : filter === 'mate' ? isMateSide(r.reason) : !isMateSide(r.reason)), [rows, filter]);

  // 누가 취소했는지 건수, 많이 고른 이유 (지금 필터 기준)
  const byWho = useMemo(() => WHO.map(w => ({ w, n: shown.filter(r => r.reason === w).length })).filter(x => x.n > 0), [shown]);
  const byWhy = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of shown) if (r.reason !== 'no_show') m.set(r.why ?? '', (m.get(r.why ?? '') ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [shown]);

  if (!isAdmin) {
    return (
      <Screen back={t('me.title')}>
        <T v="h2">{t('adminC.title')}</T>
        <T v="muted">{t('admin.only')}</T>
      </Screen>
    );
  }

  return (
    <Screen back={t('me.title')}>
      <Row between>
        <T v="h2">{t('adminC.title')}</T>
        <Button small kind="ghost" label={t('admin.refresh')} onPress={load} disabled={loading} />
      </Row>
      <T v="muted">{t('adminC.intro')}</T>
      {loading && !rows && <ActivityIndicator color={C.primary} />}

      {rows && rows.length > 0 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {(['all', 'client', 'mate'] as Filter[]).map(f => (
            <Chip key={f} small label={t(f === 'all' ? 'adminC.all' : f === 'client' ? 'adminC.fClient' : 'adminC.fMate')} on={filter === f} onPress={() => setFilter(f)} />
          ))}
        </View>
      )}

      {shown.length > 0 && (
        <Card style={{ gap: 10 }}>
          <T v="title">{t('adminC.total', { n: shown.length })}</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {byWho.map(x => <Pill key={x.w} tone={isMateSide(x.w) ? 'red' : x.w === 'client_late' ? 'amber' : 'grey'} label={`${t(`adminC.who.${x.w}` as Key)} ${x.n}`} />)}
          </View>
          {byWhy.length > 0 && (
            <>
              <T v="sec">{t('adminC.topWhy')}</T>
              {byWhy.map(([w, n]) => (
                <Row key={w || 'none'} between>
                  <T v="small" style={{ flex: 1 }}>{whyLabel(w || null, t)}</T>
                  <T v="small" style={{ fontWeight: '700' }}>{n}</T>
                </Row>
              ))}
            </>
          )}
        </Card>
      )}

      {rows && shown.length === 0 && <T v="muted" style={{ textAlign: 'center' }}>{t('adminC.empty')}</T>}
      {shown.map(r => <CancelCard key={r.id} r={r} onChanged={load} />)}
    </Screen>
  );
}

function CancelCard({ r, onChanged }: { r: live.AdminCancel; onChanged: () => void }) {
  const { t, fmtDate, showToast } = useStore();
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  async function clear() {
    setBusy(true);
    try { await live.adminClearStrike(r.id, note.trim() || undefined); showToast(t('rel.cleared')); setAsk(false); onChanged(); }
    catch (e) { showToast(t('error', { msg: (e as Error).message })); }
    finally { setBusy(false); }
  }
  const when = new Date(r.cancelledAt);
  const whenText = `${fmtDate(r.cancelledAt.slice(0, 10))} ${when.toTimeString().slice(0, 5)}`;
  const amt = (c: number) => money(c / 100);
  const moneyText = r.reason === 'client_open' || !r.payStatus
    ? t('adminC.moneyNone')
    : r.reason === 'client_late'
      // 환불은 결제 금액의 75%, Mate 몫은 나머지에서 등급 수수료를 뗀 금액이라 둘을 더해도 결제 금액이 안 돼요 (2027-01-02)
      ? t('adminC.moneyLate', { refund: amt(Math.round(r.amountCents * LATE_CANCEL_REFUND_PCT / 100)), mate: amt(r.payoutCents) })
      : t('adminC.moneyFull', { amt: amt(r.amountCents) });
  const tone = isMateSide(r.reason) ? 'red' : r.reason === 'client_late' ? 'amber' : 'grey';
  return (
    <Card style={{ gap: 8 }}>
      <Row between>
        <T v="title" numberOfLines={2} style={{ flex: 1 }}>{r.suburb || '—'}</T>
        <Pill tone={tone} label={t(`adminC.who.${r.reason}` as Key)} />
      </Row>
      <T v="small" style={{ color: C.muted }} numberOfLines={2}>{r.address}</T>
      {r.reason !== 'no_show' && <T v="body" style={{ fontWeight: '600' }}>{whyLabel(r.why, t)}</T>}
      {!!r.note && <T v="small">“{r.note}”</T>}
      <KV rows={[
        [t('adminC.when'), whenText],
        [t('adminC.inspect'), `${fmtDate(r.date)} ${r.time}`],
        [t('adminC.tier'), `${t(`tier.${r.tier}` as Key)} · ${money(r.priceCents / 100)}`],
        [t('adminC.money'), moneyText],
        [t('adminC.client'), r.requesterName || '—'],
        ...(r.mateName ? [[t('adminC.mate'), r.mateName] as [string, string]] : []),
        ...(r.strikeKind ? [[t('rel.adminPoints'), r.strikeCleared ? t('rel.adminCleared')
          : t('rel.adminPointsVal', { pts: r.strikePoints, total: r.matePoints90 ?? 0 })] as [string, string]] : []),
      ]} />
      {r.strikeKind && !r.strikeCleared && r.strikePoints > 0 && !ask && (
        <Button small kind="ghost" label={t('rel.clear')} onPress={() => setAsk(true)} />
      )}
      {ask && (
        <View style={{ gap: 8 }}>
          <T v="small">{t('rel.clearNote')}</T>
          <Field value={note} onChangeText={v => setNote(v.slice(0, 300))} placeholder={t('rel.clearPh')} />
          <Button small kind="danger" label={t('rel.clearConfirm')} disabled={busy} onPress={clear} />
          <Button small kind="ghost" label={t('cb.back')} disabled={busy} onPress={() => setAsk(false)} />
        </View>
      )}
    </Card>
  );
}
