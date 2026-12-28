// Mate 등급별 운영 수수료 카드 (수익 화면). 2026-12-28 YC 결정: 시작 20% · 실버 18% · 골드 15% · 플래티넘 12.5%
// 한눈에 보이게: 위에 등급 배지 + 내 몫(큰 글씨), 가운데 완료·별점·다음 등급까지, 아래 단계별 진행 막대
import { StyleSheet, Text, View } from 'react-native';

import { C, F, R, S } from '@/constants/theme';
import { FEE_TIERS, feeTier, nextFeeTier, pctOf, type FeeTierId } from '@/lib/domain';
import type { Key } from '@/lib/i18n';
import { useStore } from '@/lib/store';

/** 등급 색 (배지·단계 점). 흰 글자가 잘 보이는 진한 색으로 */
export const TIER_COLOR: Record<FeeTierId, string> = {
  start: C.primary,
  silver: '#7D8B94',
  gold: '#B8780F',
  platinum: '#33424B',
};

const clamp = (n: number) => Math.max(0, Math.min(1, n));

export function FeeTierCard() {
  const { feeInfo, t, fmtDate } = useStore();
  const tier = feeTier(feeInfo.tier);
  const idx = FEE_TIERS.findIndex(x => x.id === tier.id);
  const next = nextFeeTier(tier.id);
  const name = (id: string) => t(`fee.tier.${id}` as Key);
  const color = TIER_COLOR[tier.id];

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
        <View style={[st.medal, { backgroundColor: color }]}>
          <Text style={st.medalStar}>★</Text>
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <View style={st.badge}>
            <Text style={st.badgeLeft}>★ Mate</Text>
            <Text style={[st.badgeRight, { backgroundColor: color }]}>{name(tier.id)}</Text>
          </View>
          <Text style={st.keep}>{t('fee.keep', { keep: pctOf(1 - feeInfo.rate) })}</Text>
          <Text style={st.feeLine}>{t('fee.feeLine', { fee: pctOf(feeInfo.rate) })}</Text>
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
                  <View style={[st.dot, reached ? { backgroundColor: TIER_COLOR[x.id], borderColor: TIER_COLOR[x.id] } : null, current && st.dotNow]}>
                    <Text style={[st.dotStar, reached && { color: '#fff' }]}>★</Text>
                  </View>
                  <Half fill={outFill} hidden={i === FEE_TIERS.length - 1} />
                </View>
                <Text style={[st.stepName, current && { fontFamily: F.display }]} numberOfLines={1}>{name(x.id)}</Text>
                <Text style={st.stepReq}>{x.done ? t('fee.stepReq', { done: x.done, rating: x.rating }) : t('fee.stepAll')}</Text>
                <Text style={[st.stepFee, current && { color: C.fg, fontFamily: F.semibold }]}>{t('fee.stepFee', { fee: pctOf(x.rate) })}</Text>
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
  medal: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: C.accent },
  medalStar: { color: '#fff', fontSize: 30, lineHeight: 34 },
  badge: { flexDirection: 'row', alignSelf: 'flex-start', borderRadius: 6, overflow: 'hidden' },
  badgeLeft: { backgroundColor: '#061512', color: '#fff', fontFamily: F.semibold, fontSize: 13, paddingHorizontal: 8, paddingVertical: 3 },
  badgeRight: { color: '#fff', fontFamily: F.semibold, fontSize: 13, paddingHorizontal: 10, paddingVertical: 3 },
  keep: { color: '#fff', fontFamily: F.display, fontSize: 28, lineHeight: 34 },
  feeLine: { color: C.navyMuted, fontFamily: F.medium, fontSize: 14 },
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
  track: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', height: 38, marginBottom: 4 },
  half: { flex: 1, height: 4, backgroundColor: C.line, borderRadius: 2, overflow: 'hidden' },
  dot: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: C.line, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' },
  dotNow: { width: 36, height: 36, borderRadius: 18, borderWidth: 3, borderColor: C.accent },
  dotStar: { color: '#A4ACA8', fontSize: 15, lineHeight: 18 },
  stepName: { color: C.fg, fontFamily: F.semibold, fontSize: 14 },
  stepReq: { color: C.muted, fontFamily: F.regular, fontSize: 11, textAlign: 'center' },
  stepFee: { color: C.muted, fontFamily: F.regular, fontSize: 12 },
  msg: { color: C.fg, fontFamily: F.medium, fontSize: 14, lineHeight: 20 },
  note: { color: C.muted, fontFamily: F.regular, fontSize: 12, lineHeight: 17 },
});
