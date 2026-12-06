import { router } from 'expo-router';

import { Screen } from '@/components/screen';
import { JobSummary, T } from '@/components/ui';
import { ACTIVE_MATE_STATUSES } from '@/lib/domain';
import { useStore } from '@/lib/store';

export default function MateSchedule() {
  const { jobs, meId, t } = useStore();
  // 끝난 일감도 최근 것부터 보여서, 끝난 뒤에도 채팅·리포트를 다시 볼 수 있게
  const mine = jobs.filter(j => j.mateId === meId && ACTIVE_MATE_STATUSES.includes(j.status)).sort((a, b) => a.date.localeCompare(b.date));
  const applied = jobs.filter(j => j.status === 'open' && j.applicants.includes(meId));
  const done = jobs.filter(j => j.mateId === meId && j.status === 'completed').sort((a, b) => b.date.localeCompare(a.date)).slice(0, 20);
  return (
    <Screen>
      <T v="h2">{t('schedule.title')}</T>
      {mine.length === 0 && <T v="muted" style={{ textAlign: 'center', padding: 20 }}>{t('schedule.empty')}</T>}
      {mine.map(j => <JobSummary key={j.id} job={j} mateView onPress={() => router.push(`/task/${j.id}`)} />)}
      {applied.length > 0 && <T v="sec">{t('schedule.applied', { n: applied.length })}</T>}
      {applied.map(j => <JobSummary key={j.id} job={j} mateView onPress={() => router.push(`/task/${j.id}`)} />)}
      {done.length > 0 && <T v="sec">{t('schedule.done', { n: done.length })}</T>}
      {done.map(j => <JobSummary key={j.id} job={j} mateView onPress={() => router.push(`/task/${j.id}`)} />)}
    </Screen>
  );
}
