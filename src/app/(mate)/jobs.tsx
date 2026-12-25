import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { AlertArea } from '@/components/alert-area';
import { MateSetup } from '@/components/mate-setup';
import { ReliabilityNote } from '@/components/reliability-note';
import { Screen } from '@/components/screen';
import { Button, Callout, ICONS, JobSummary, Row, T } from '@/components/ui';
import { LAUNCH_CITY, distanceKm } from '@/lib/domain';
import * as live from '@/lib/live';
import { useSpokenT } from '@/lib/spoken';
import { useStore } from '@/lib/store';

export default function MateJobs() {
  const { jobs, live: isLive, isMate, meId, showToast, t, profile } = useStore();
  const st = useSpokenT();
  // 알림 위치: undefined = 불러오는 중. 데모 모드는 화면에서만 기억합니다.
  const [area, setArea] = useState<live.MateArea | null | undefined>(isLive ? undefined : null);
  useEffect(() => {
    if (!isLive || !isMate) return;
    live.getMateArea(meId).then(setArea).catch(() => setArea(null));
  }, [isLive, isMate, meId]);

  async function saveArea(a: live.MateArea | null) {
    if (isLive) {
      try {
        await (a ? live.setMateArea(a) : live.clearMateArea());
      } catch (e) {
        showToast(e instanceof Error ? e.message : String(e));
        return false;
      }
    }
    setArea(a && { ...a, lat: Math.round(a.lat * 1000) / 1000, lng: Math.round(a.lng * 1000) / 1000 });
    return true;
  }

  // 거리: 알림 위치와 매물 좌표가 있으면 계산 (데모는 예시 값)
  const withKm = jobs.map(j => (area && j.lat != null && j.lng != null ? { ...j, km: distanceKm(area.lat, area.lng, j.lat, j.lng) } : isLive ? { ...j, km: undefined } : j));
  const open = withKm.filter(j => j.status === 'open' && !(isLive && j.mine)).sort((a, b) => (a.km ?? 99) - (b.km ?? 99) || a.date.localeCompare(b.date));
  return (
    <Screen>
      <Row between><T v="h2">{t('jobs.title')}</T><T v="muted">{t('jobs.area', { city: LAUNCH_CITY })}</T></Row>
      <MateSetup />
      {isMate && <ReliabilityNote />}
      {isLive && isMate && !!profile && profile.mateLangs.length === 0 && (
        <Callout icon={ICONS.people}>
          <T v="small">{st('nudge')}</T>
          <View style={{ marginTop: 6 }}><Button small kind="light" label={st('nudgeCta')} onPress={() => router.push('/me')} /></View>
        </Callout>
      )}
      {(!isLive || isMate) && area !== undefined && <AlertArea area={area} onSave={saveArea} />}
      {!(isLive && !isMate) && open.length === 0 && <T v="muted" style={{ textAlign: 'center', padding: 20 }}>{t('jobs.empty')}</T>}
      {open.map(j => <JobSummary key={j.id} job={j} mateView onPress={() => router.push(`/task/${j.id}`)} />)}
    </Screen>
  );
}
