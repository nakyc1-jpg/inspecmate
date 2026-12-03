import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/screen';
import { Button, Callout, JobSummary, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { useStore } from '@/lib/store';

export default function RequesterHome() {
  const { jobs, t } = useStore();
  const mine = jobs.filter(j => j.mine);
  const isPast = (s: string) => s === 'completed' || s === 'cancelled';
  const active = mine.filter(j => !isPast(j.status));
  const past = mine.filter(j => isPast(j.status));
  const needs = mine.filter(j => j.status === 'reported' || (j.status === 'open' && j.applicants.length > 0));

  return (
    <Screen>
      <View style={styles.hero}>
        <Text style={styles.heroTitle}>{t('home.heroTitle')}</Text>
        <Text style={styles.heroBody}>{t('home.heroBody')}</Text>
        <Button kind="light" small label={t('home.heroCta')} onPress={() => router.navigate('/new')} />
      </View>

      {needs.length > 0 && <Callout tone="amber">{t('home.needs', { n: needs.length })}</Callout>}

      <T v="sec">{t('home.active', { n: active.length })}</T>
      {active.length === 0 && <T v="muted" style={{ textAlign: 'center', padding: 20 }}>{t('home.empty')}</T>}
      {active.map(j => <JobSummary key={j.id} job={j} onPress={() => router.push(`/job/${j.id}`)} />)}

      {past.length > 0 && <T v="sec">{t('home.past', { n: past.length })}</T>}
      {past.map(j => <JobSummary key={j.id} job={j} onPress={() => router.push(`/job/${j.id}`)} />)}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: C.primary, borderRadius: 14, padding: 20, gap: 10 },
  heroTitle: { color: '#fff', fontSize: 22, fontWeight: '700', letterSpacing: -0.3 },
  heroBody: { color: 'rgba(255,255,255,0.88)', fontSize: 14, lineHeight: 20 },
});
