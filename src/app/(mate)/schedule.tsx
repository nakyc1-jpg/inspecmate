import { router } from 'expo-router';

import { Screen } from '@/components/screen';
import { JobSummary, T } from '@/components/ui';
import { ACTIVE_MATE_STATUSES, ME_MATE } from '@/lib/domain';
import { useStore } from '@/lib/store';

export default function MateSchedule() {
  const { jobs, t } = useStore();
  const mine = jobs.filter(j => j.mateId === ME_MATE && ACTIVE_MATE_STATUSES.includes(j.status)).sort((a, b) => a.date.localeCompare(b.date));
  const applied = jobs.filter(j => j.status === 'open' && j.applicants.includes(ME_MATE));
  return (
    <Screen>
      <T v="h2">{t('schedule.title')}</T>
      {mine.length === 0 && <T v="muted" style={{ textAlign: 'center', padding: 20 }}>{t('schedule.empty')}</T>}
      {mine.map(j => <JobSummary key={j.id} job={j} mateView onPress={() => router.push(`/task/${j.id}`)} />)}
      {applied.length > 0 && <T v="sec">{t('schedule.applied', { n: applied.length })}</T>}
      {applied.map(j => <JobSummary key={j.id} job={j} mateView onPress={() => router.push(`/task/${j.id}`)} />)}
    </Screen>
  );
}
