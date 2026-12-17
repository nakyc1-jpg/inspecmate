// 관리자: 아직 Mate가 정해지지 않은 의뢰(매칭 대기) 목록 + 동네별 요약
// 어디에 수요가 있는지 보고, 필요하면 관리자가 직접 Mate로 지원할 수 있어요 (일반 Mate 지원 화면으로 이동).
// 관리자만 열 수 있어요 (profiles.is_admin). 데이터는 supabase_admin_open_jobs.sql 의 admin_open_jobs 함수가 줘요.
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Screen } from '@/components/screen';
import { Button, Card, KV, Pill, Row, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { money, parseSpoken } from '@/lib/domain';
import type { Key, TFn } from '@/lib/i18n';
import * as live from '@/lib/live';
import { prefList } from '@/lib/spoken';
import { useStore } from '@/lib/store';

/** 등록 후 지난 시간: 45분 / 5시간 / 3일 */
function waited(iso: string, t: TFn) {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (min < 60) return t('adminO.ageMin', { n: min });
  if (min < 48 * 60) return t('adminO.ageHour', { n: Math.round(min / 60) });
  return t('adminO.ageDay', { n: Math.round(min / 1440) });
}

interface Area { suburb: string; n: number; noApply: number; past: number; matesNear: number | null }

export default function AdminOpenJobs() {
  const { t, live: isLive, profile, showToast } = useStore();
  const [rows, setRows] = useState<live.AdminOpenJob[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPast, setShowPast] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try { setRows(await live.adminOpenJobs(60)); }
    catch (e) {
      const msg = (e as Error).message;
      showToast(/admin_open_jobs|schema cache|function/i.test(msg) ? t('adminO.needSql') : t('error', { msg }));
    }
    finally { setLoading(false); }
  }, [showToast, t]);

  const isAdmin = isLive && !!profile?.is_admin;
  useEffect(() => { if (isAdmin) load(); }, [isAdmin, load]);

  // 동네별 요약: 대기 많은 동네 먼저
  const areas = useMemo<Area[]>(() => {
    const m = new Map<string, Area>();
    for (const r of rows ?? []) {
      const key = (r.suburb || '—').trim();
      const a = m.get(key.toLowerCase()) ?? { suburb: key, n: 0, noApply: 0, past: 0, matesNear: null };
      a.n += 1;
      if (r.applicants === 0) a.noApply += 1;
      if (r.past) a.past += 1;
      if (r.matesNear != null) a.matesNear = Math.max(a.matesNear ?? 0, r.matesNear);
      m.set(key.toLowerCase(), a);
    }
    return [...m.values()].sort((x, y) => y.n - x.n || y.noApply - x.noApply);
  }, [rows]);

  if (!isAdmin) {
    return (
      <Screen back={t('me.title')}>
        <T v="h2">{t('adminO.title')}</T>
        <T v="muted">{t('admin.only')}</T>
      </Screen>
    );
  }

  const upcoming = rows?.filter(r => !r.past) ?? [];
  const past = rows?.filter(r => r.past) ?? [];
  const noApply = upcoming.filter(r => r.applicants === 0).length;

  return (
    <Screen back={t('me.title')}>
      <Row between>
        <T v="h2">{t('adminO.title')}</T>
        <Button small kind="ghost" label={t('admin.refresh')} onPress={load} disabled={loading} />
      </Row>
      <T v="muted">{t('adminO.intro')}</T>
      {loading && !rows && <ActivityIndicator color={C.primary} />}

      {rows && (
        <Row style={{ gap: 8, flexWrap: 'wrap' }}>
          <Pill tone="blue" label={t('adminO.cntUpcoming', { n: upcoming.length })} />
          <Pill tone={noApply ? 'red' : 'grey'} label={t('adminO.cntNoApply', { n: noApply })} />
          <Pill tone="grey" label={t('adminO.cntPast', { n: past.length })} />
        </Row>
      )}

      {areas.length > 0 && (
        <>
          <T v="sec">{t('adminO.byArea')}</T>
          <Card style={{ gap: 8 }}>
            {areas.slice(0, 15).map(a => (
              <View key={a.suburb} style={{ gap: 2 }}>
                <T v="body" style={{ fontWeight: '600' }} numberOfLines={1}>{a.suburb}</T>
                <T v="small" style={{ color: C.muted }}>
                  {t('adminO.areaLine', { n: a.n, none: a.noApply, past: a.past })}
                  {a.matesNear != null ? ` · ${t('adminO.areaMates', { n: a.matesNear })}` : ''}
                </T>
              </View>
            ))}
            <T v="xs">{t('adminO.areaHint')}</T>
          </Card>
        </>
      )}

      {rows && upcoming.length === 0 && <T v="muted" style={{ textAlign: 'center' }}>{t('adminO.empty')}</T>}
      {upcoming.length > 0 && <T v="sec">{t('adminO.upcoming')}</T>}
      {upcoming.map(r => <OpenJobCard key={r.id} r={r} />)}

      {past.length > 0 && (
        <>
          <Button small kind="ghost" label={showPast ? t('adminO.hidePast') : t('adminO.showPast', { n: past.length })} onPress={() => setShowPast(v => !v)} />
          {showPast && <T v="xs">{t('adminO.pastHint')}</T>}
          {showPast && past.map(r => <OpenJobCard key={r.id} r={r} />)}
        </>
      )}
    </Screen>
  );
}

function OpenJobCard({ r }: { r: live.AdminOpenJob }) {
  const { t, fmtDate, profile, meId, refresh, setMode, showToast } = useStore();
  const [busy, setBusy] = useState(false);
  const own = r.requesterId === meId;
  const canTake = !r.past && !own && !!profile?.is_mate;

  async function take() {
    setBusy(true);
    try {
      await refresh(); // 내 목록에 이 의뢰가 들어오게 새로고침
      setMode('mate');
      router.push({ pathname: '/task/[id]', params: { id: r.id } });
    } catch (e) {
      showToast(t('error', { msg: (e as Error).message }));
    } finally { setBusy(false); }
  }

  const status = r.past
    ? <Pill tone="grey" label={t('adminO.missed')} />
    : r.applicants === 0
      ? <Pill tone="red" label={t('adminO.noApply')} />
      : <Pill tone="amber" label={t('adminO.waitingClient', { n: r.applicants })} />;
  const mates = r.matesNear == null ? t('adminO.noGeo') : t('adminO.matesNear', { n: r.matesNear });
  const alert = t(`adminO.alert${Math.min(2, Math.max(0, r.alertStage))}` as Key);

  return (
    <Card style={{ gap: 8 }}>
      <Row between>
        <T v="title" numberOfLines={2} style={{ flex: 1 }}>{r.suburb}</T>
        {status}
      </Row>
      <T v="small" style={{ color: C.muted }} numberOfLines={2}>{r.address}</T>
      <KV rows={[
        [t('adminO.when'), `${fmtDate(r.date)} ${r.time}`],
        [t('adminO.tier'), `${t(`tier.${r.tier}` as Key)} · ${money(r.priceCents / 100)}`],
        [t('adminO.waited'), waited(r.createdAt, t)],
        [t('adminO.mates'), `${mates} · ${alert}`],
        ...(parseSpoken(r.prefLang).length ? [[t('adminO.lang'), prefList(parseSpoken(r.prefLang))] as [string, string]] : []),
        [t('adminO.client'), r.requesterName || '—'],
      ]} />
      {canTake && <Button small label={t('adminO.take')} disabled={busy} onPress={take} />}
      {!r.past && !own && !profile?.is_mate && <T v="xs">{t('adminO.needMate')}</T>}
      {!r.past && own && <T v="xs">{t('adminO.own')}</T>}
    </Card>
  );
}
