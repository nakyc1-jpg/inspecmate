// Mate 등급별 운영 수수료 카드 (수익 화면). 2026-12-28 YC 결정: 시작 20% · 실버 18% · 골드 15% · 플래티넘 12.5%
// 한눈에 보이게: 위에 등급 메달(등급마다 다른 그림) + 등급 이름(큰 글씨)·운영 수수료, 가운데 완료·별점·다음 등급까지, 아래 단계별 진행 막대
import { router } from 'expo-router';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { C, F, R, S } from '@/constants/theme';
import { FEE_TIERS, feeTier, nextFeeTier, pctOf, type FeeTierId } from '@/lib/domain';
import type { Key } from '@/lib/i18n';
import { useStore } from '@/lib/store';

/** 등급 메달 그림 (브론즈 별 1개 · 실버 2개 · 골드 3개 · 플래티넘 별+점 테두리, Inspecto 색 리본) */
export const MEDAL: Record<FeeTierId, number> = {
  start: require('@/assets/images/medal-bronze.png'),
  silver: require('@/assets/images/medal-silver.png'),
  gold: require('@/assets/images/medal-gold.png'),
  platinum: require('@/assets/images/medal-platinum.png'),
};
const MEDAL_RATIO = 224 / 192; // 세로 / 가로
const DISC_Y = 0.64;           // 메달 동그라미 가운데 높이 (그림 위에서부터 비율)
const STEP_W = 34;
/** 기본(20%)보다 낮아진 수수료는 초록색으로 (혜택처럼 보이게) */
const LOW_FEE = '#1C7A3E';
const LOW_FEE_DARK = '#8FE3A8'; // 어두운 띠 위

const clamp = (n: number) => Math.max(0, Math.min(1, n));

export function FeeTierCard() {
  const { feeInfo, t, fmtDate } = useStore();
  const tier = feeTier(feeInfo.tier);
  const idx = FEE_TIERS.findIndex(x => x.id === tier.id);
  const next = nextFeeTier(tier.id);
  const name = (id: string) => t(`fee.tier.${id}` as Key);

  // 단계 사이 막대가 얼마나 찼는지 (k번째 점 → k+1번째 점)
  const seg = (k: number) => {
    if (k < idx) return 1;
    if (k > idx || !next) return 0;
    return clamp((feeInfo.done - tier.done) / (next.done - tier.done));
  };
  const left = next ? Math.max(0, next.done - feeInfo.done) : 0;
  const ratingShort = !!next && left === 0 && feeInfo.rating < next.rating;

  return (
    <View style={st.card}>
      {/* 등급 배지 + 내 몫 */}
      <View style={st.head}>
        <Image source={MEDAL[tier.id]} style={{ width: 64, height: 64 * MEDAL_RATIO }} resizeMode="contain" accessibilityIgnoresInvertColors />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={st.keep}>{t('fee.tierTitle', { tier: name(tier.id) })}</Text>
          <Text style={[st.feeLine, feeInfo.rate < FEE_TIERS[0].rate && { color: LOW_FEE_DARK }]}>{t('fee.feeLine', { fee: pctOf(feeInfo.rate) })}</Text>
        </View>
      </View>

      {/* 완료 · 별점 · 다음 등급까지 */}
      <View style={st.stats}>
        <Stat label={t('fee.statDone')} value={t('fee.jobs', { n: feeInfo.done })} />
        <View style={st.divider} />
        <Stat label={t('fee.statRating')} value={feeInfo.rating ? `★ ${feeInfo.rating.toFixed(1)}` : '–'} />
        <View style={st.divider} />
        <Stat label={t('fee.statNext')} value={next ? t('fee.jobs', { n: left }) : t('fee.statTop')} />
      </View>

      {/* 단계별 진행 */}
      <View style={st.body}>
        <View style={st.progHead}>
          <Text style={st.progTitle}>{t('fee.progress')}</Text>
          {next && <Text style={st.progCount}>{t('fee.progressCount', { done: feeInfo.done, target: next.done })}</Text>}
        </View>
        <View style={st.steps}>
          {FEE_TIERS.map((x, i) => {
            const reached = i <= idx;
            const current = i === idx;
            const inFill = i > 0 ? clamp(seg(i - 1) * 2 - 1) : 0;  // 왼쪽 반 = 앞 막대의 뒤쪽 절반
            const outFill = i < FEE_TIERS.length - 1 ? clamp(seg(i) * 2) : 0; // 오른쪽 반 = 다음 막대의 앞쪽 절반
            return (
              <View key={x.id} style={st.step}>
                <View style={st.track}>
                  <Half fill={inFill} hidden={i === 0} />
                  <Image source={MEDAL[x.id]} resizeMode="contain"
                    style={{ width: current ? STEP_W + 8 : STEP_W, height: (current ? STEP_W + 8 : STEP_W) * MEDAL_RATIO, opacity: reached ? 1 : 0.3 }} />
                  <Half fill={outFill} hidden={i === FEE_TIERS.length - 1} />
                </View>
                <Text style={[st.stepName, current && { fontFamily: F.display }]} numberOfLines={1}>{name(x.id)}</Text>
                <Text style={st.stepReq}>{x.done ? t('fee.stepReq', { done: x.done, rating: x.rating }) : t('fee.stepAll')}</Text>
                <Text style={[st.stepFee, x.rate < FEE_TIERS[0].rate && { color: LOW_FEE }, current && { fontFamily: F.semibold }]}>{t('fee.stepFee', { fee: pctOf(x.rate) })}</Text>
              </View>
            );
          })}
        </View>

        {feeInfo.noShowUntil
          ? <Text style={[st.msg, { color: C.red }]}>{t('fee.noShow', { date: fmtDate(feeInfo.noShowUntil.slice(0, 10)) })}</Text>
          : next
            ? <Text style={st.msg}>{ratingShort
              ? t('fee.needRating', { tier: name(next.id), rating: next.rating })
              : t('fee.need', { n: left, tier: name(next.id), fee: pctOf(next.rate) })}</Text>
            : <Text style={st.msg}>{t('fee.top')}</Text>}
        <Text style={st.note}>{t('fee.locked')}</Text>
      </View>
    </View>
  );
}

/** 내 계정 화면용 한 줄: 메달 · 실버 Mate · 운영 수수료 18% >. 누르면 수익 화면의 큰 카드로 */
export function FeeTierRow() {
  const { feeInfo, t, setMode } = useStore();
  const tier = feeTier(feeInfo.tier);
  const low = feeInfo.rate < FEE_TIERS[0].rate;
  return (
    <Pressable onPress={() => { setMode('mate'); router.push('/earnings'); }} accessibilityRole="link" style={st.row}>
      <Image source={MEDAL[tier.id]} style={{ width: 28, height: 28 * MEDAL_RATIO }} resizeMode="contain" />
      <Text style={st.rowName} numberOfLines={1}>{t('fee.tierTitle', { tier: t(`fee.tier.${tier.id}` as Key) })}</Text>
      <Text style={[st.rowFee, low && { color: LOW_FEE }]} numberOfLines={1}>· {t('fee.feeLine', { fee: pctOf(feeInfo.rate) })}</Text>
      <Text style={st.rowChevron}>›</Text>
    </Pressable>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 2 }}>
      <Text style={st.statLabel} numberOfLines={1}>{label}</Text>
      <Text style={st.statValue} numberOfLines={1}>{value}</Text>
    </View>
  );
}

/** 점 양옆 막대 반쪽. fill 0~1 만큼 teal로 채워요 */
function Half({ fill, hidden }: { fill: number; hidden?: boolean }) {
  return (
    <View style={[st.half, hidden && { backgroundColor: 'transparent' }]}>
      {!hidden && fill > 0 && <View style={{ width: `${fill * 100}%`, height: '100%', backgroundColor: C.primary, borderRadius: 2 }} />}
    </View>
  );
}

const st = StyleSheet.create({
  card: { backgroundColor: C.surface, borderRadius: R.card, borderWidth: 1, borderColor: C.line, overflow: 'hidden' },
  head: { backgroundColor: C.navy, flexDirection: 'row', alignItems: 'center', gap: S.lg, padding: S.lg },
  keep: { color: '#fff', fontFamily: F.display, fontSize: 28, lineHeight: 34 },
  feeLine: { color: C.navyMuted, fontFamily: F.medium, fontSize: 15 },
  stats: { flexDirection: 'row', alignItems: 'center', paddingVertical: S.md, borderBottomWidth: 1, borderBottomColor: C.line },
  divider: { width: 1, alignSelf: 'stretch', backgroundColor: C.line },
  statLabel: { color: C.muted, fontFamily: F.regular, fontSize: 12 },
  statValue: { color: C.fg, fontFamily: F.display, fontSize: 18 },
  body: { padding: S.lg, gap: S.md },
  progHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  progTitle: { color: C.muted, fontFamily: F.medium, fontSize: 14 },
  progCount: { color: C.fg, fontFamily: F.semibold, fontSize: 14 },
  steps: { flexDirection: 'row' },
  step: { flex: 1, alignItems: 'center', gap: 2 },
  // 막대는 메달 동그라미 가운데 높이에 (가장 큰 메달 기준으로 아래 맞춤)
  track: { flexDirection: 'row', alignItems: 'flex-end', alignSelf: 'stretch', height: (STEP_W + 8) * MEDAL_RATIO, marginBottom: 4 },
  half: { flex: 1, height: 4, backgroundColor: C.line, borderRadius: 2, overflow: 'hidden', marginBottom: STEP_W * MEDAL_RATIO * (1 - DISC_Y) - 2 },
  stepName: { color: C.fg, fontFamily: F.semibold, fontSize: 14 },
  stepReq: { color: C.muted, fontFamily: F.regular, fontSize: 11, textAlign: 'center' },
  stepFee: { color: C.muted, fontFamily: F.regular, fontSize: 12 },
  msg: { color: C.fg, fontFamily: F.medium, fontSize: 14, lineHeight: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.surface, borderRadius: R.card, borderWidth: 1, borderColor: C.line, paddingHorizontal: S.lg, paddingVertical: S.md },
  rowName: { color: C.fg, fontFamily: F.display, fontSize: 16 },
  rowFee: { flex: 1, color: C.muted, fontFamily: F.medium, fontSize: 14 },
  rowChevron: { color: C.muted, fontSize: 22, lineHeight: 24 },
  note: { color: C.muted, fontFamily: F.regular, fontSize: 12, lineHeight: 17 },
});
