import { router } from 'expo-router';

import { Screen } from '@/components/screen';
import { JobSummary, Row, T } from '@/components/ui';
import { LAUNCH_CITY } from '@/lib/domain';
import { useStore } from '@/lib/store';

export default function MateJobs() {
  const { jobs, t } = useStore();
  // TODO: 실제 위치 기준 거리 계산 (Google Places + 기기 GPS)
  const open = jobs.filter(j => j.status === 'open').sort((a, b) => a.km - b.km);
  return (
    <Screen>
      <Row between><T v="h2">{t('jobs.title')}</T><T v="muted">{t('jobs.area', { city: LAUNCH_CITY })}</T></Row>
      {open.length === 0 && <T v="muted" style={{ textAlign: 'center', padding: 20 }}>{t('jobs.empty')}</T>}
      {open.map(j => <JobSummary key={j.id} job={j} mateView onPress={() => router.push(`/task/${j.id}`)} />)}
    </Screen>
  );
}
