import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Screen } from '@/components/screen';
import { Button, Callout, Card, ICONS, Icon, JobSummary, Row, T } from '@/components/ui';
import { C, F } from '@/constants/theme';
import { useStore } from '@/lib/store';
import { Text } from '@/components/text';

export default function RequesterHome() {
  const { jobs, t, promos } = useStore();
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
      {promos.welcome && <Callout tone="green">{t('home.welcome')}</Callout>}
      <Card onPress={() => router.push('/bundles')}>
        <Row>
          <Icon name={ICONS.wallet} color={C.primary} />
          <T v="title" style={{ flex: 1 }}>{promos.credits.length ? t('home.credits', { n: promos.credits.length }) : t('home.bundle')}</T>
        </Row>
        <T v="muted">{t('home.bundleBody')}</T>
      </Card>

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
  heroTitle: { color: '#fff', fontSize: 22, fontFamily: F.display, letterSpacing: -0.3 },
  heroBody: { color: 'rgba(255,255,255,0.88)', fontSize: 14, lineHeight: 20 },
});
