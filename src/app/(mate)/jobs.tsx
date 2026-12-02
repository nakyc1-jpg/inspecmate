import { router } from 'expo-router';

import { Screen } from '@/components/screen';
import { JobSummary, Row, T } from '@/components/ui';
import { LAUNCH_CITY } from '@/lib/domain';
import { useStore } from '@/lib/store';

export default function MateJobs() {
  const { jobs } = useStore();
  // TODO: 실제 위치 기준 거리 계산 (Google Places + 기기 GPS)
  const open = jobs.filter(j => j.status === 'open').sort((a, b) => a.km - b.km);
  return (
    <Screen>
      <Row between><T v="h2">근처 일감</T><T v="muted">{LAUNCH_CITY} · 5km 이내</T></Row>
      {open.length === 0 && <T v="muted" style={{ textAlign: 'center', padding: 20 }}>지금은 열린 일감이 없어요.</T>}
      {open.map(j => <JobSummary key={j.id} job={j} mateView onPress={() => router.push(`/task/${j.id}`)} />)}
    </Screen>
  );
}
