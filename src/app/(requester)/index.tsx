import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/screen';
import { Button, Callout, JobSummary, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { useStore } from '@/lib/store';

export default function RequesterHome() {
  const { jobs } = useStore();
  const mine = jobs.filter(j => j.mine);
  const isPast = (s: string) => s === 'completed' || s === 'cancelled';
  const active = mine.filter(j => !isPast(j.status));
  const past = mine.filter(j => isPast(j.status));
  const needs = mine.filter(j => j.status === 'reported' || (j.status === 'open' && j.applicants.length > 0));

  return (
    <Screen>
      <View style={styles.hero}>
        <Text style={styles.heroTitle}>인스펙션, 못 가도 괜찮아요</Text>
        <Text style={styles.heroBody}>매물 링크와 시간만 올리면 인증된 Mate가 대신 보고 사진·영상 리포트와 신청 링크를 전해드려요.</Text>
        <Button kind="light" small label="인스펙션 의뢰하기" onPress={() => router.navigate('/new')} />
      </View>

      {needs.length > 0 && <Callout tone="amber">{`확인이 필요한 의뢰가 ${needs.length}건 있어요.`}</Callout>}

      <T v="sec">진행 중 {active.length}</T>
      {active.length === 0 && <T v="muted" style={{ textAlign: 'center', padding: 20 }}>진행 중인 의뢰가 없어요.</T>}
      {active.map(j => <JobSummary key={j.id} job={j} onPress={() => router.push(`/job/${j.id}`)} />)}

      {past.length > 0 && <T v="sec">지난 의뢰 {past.length}</T>}
      {past.map(j => <JobSummary key={j.id} job={j} onPress={() => router.push(`/job/${j.id}`)} />)}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: C.primary, borderRadius: 14, padding: 20, gap: 10 },
  heroTitle: { color: '#fff', fontSize: 22, fontWeight: '700', letterSpacing: -0.3 },
  heroBody: { color: 'rgba(255,255,255,0.88)', fontSize: 14, lineHeight: 20 },
});
