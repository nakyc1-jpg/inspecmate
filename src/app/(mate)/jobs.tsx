import { router } from 'expo-router';

import { MateSetup } from '@/components/mate-setup';
import { Screen } from '@/components/screen';
import { JobSummary, Row, T } from '@/components/ui';
import { LAUNCH_CITY } from '@/lib/domain';
import { useStore } from '@/lib/store';

export default function MateJobs() {
  const { jobs, live, isMate, t } = useStore();
  // TODO: 실제 위치 기준 거리 계산 (Google Places + 기기 GPS)
  const open = jobs.filter(j => j.status === 'open' && !(live && j.mine)).sort((a, b) => (a.km ?? 99) - (b.km ?? 99) || a.date.localeCompare(b.date));
  return (
    <Screen>
      <Row between><T v="h2">{t('jobs.title')}</T><T v="muted">{t('jobs.area', { city: LAUNCH_CITY })}</T></Row>
      <MateSetup />
      {!(live && !isMate) && open.length === 0 && <T v="muted" style={{ textAlign: 'center', padding: 20 }}>{t('jobs.empty')}</T>}
      {open.map(j => <JobSummary key={j.id} job={j} mateView onPress={() => router.push(`/task/${j.id}`)} />)}
    </Screen>
  );
}
