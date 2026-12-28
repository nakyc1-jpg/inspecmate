import { Image as ExpoImage } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import type { ReactNode } from 'react';
import { Image, Pressable, StyleSheet, View, type ColorValue, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { C, F, R, S } from '@/constants/theme';
import { APP_LINK_DIRECT, MULTI_ROOMS, isTopMate, promiseRate, STATUS, STEP_COUNT, isPropertyCheck, jobPrice, money, roomKind, roomNum, sortRooms, tierOf, type Job, type Mate, type Photo, type SpokenId, type Status, type Tone } from '@/lib/domain';
import type { Key, TFn } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import { prefList, spokenList, useSpokenT } from '@/lib/spoken';
import { Text } from './text';
import { VideoBox } from './video';

/* ---------- 아이콘 ---------- */
type SymbolName = { ios: string; android: string };
export const ICONS = {
  home: { ios: 'house', android: 'home' },
  plus: { ios: 'plus.circle', android: 'add_circle' },
  shield: { ios: 'checkmark.shield', android: 'verified_user' },
  search: { ios: 'magnifyingglass', android: 'search' },
  cal: { ios: 'calendar', android: 'calendar_month' },
  wallet: { ios: 'creditcard', android: 'account_balance_wallet' },
  pin: { ios: 'mappin.and.ellipse', android: 'location_on' },
  lock: { ios: 'lock', android: 'lock' },
  info: { ios: 'info.circle', android: 'info' },
  camera: { ios: 'camera', android: 'photo_camera' },
  back: { ios: 'chevron.left', android: 'chevron_left' },
  clock: { ios: 'clock', android: 'schedule' },
  person: { ios: 'person.crop.circle', android: 'account_circle' },
  chevron: { ios: 'chevron.right', android: 'chevron_right' },
  people: { ios: 'person.2', android: 'group' },
  check: { ios: 'checkmark', android: 'check' },
  eye: { ios: 'eye', android: 'visibility' },
  eyeOff: { ios: 'eye.slash', android: 'visibility_off' },
} satisfies Record<string, SymbolName>;

export function Icon({ name, color = C.fg, size = 20 }: { name: SymbolName; color?: ColorValue; size?: number }) {
  return (
    <SymbolView
      // 타입이 SF Symbol 이름 리터럴만 받으므로 any 캐스팅
      name={{ ios: name.ios as any, android: name.android as any, web: name.android as any }}
      tintColor={color}
      size={size}
    />
  );
}

/* ---------- 텍스트 ---------- */
export function T({ children, style, v = 'body', numberOfLines }: { children: ReactNode; style?: StyleProp<TextStyle>; v?: keyof typeof text; numberOfLines?: number }) {
  return <Text style={[text[v], style]} numberOfLines={numberOfLines}>{children}</Text>;
}
const text = StyleSheet.create({
  h1: { fontSize: 22, fontFamily: F.display, color: C.fg, letterSpacing: -0.3 },
  h2: { fontSize: 20, fontFamily: F.display, color: C.fg, letterSpacing: -0.2 },
  title: { fontSize: 16, fontWeight: '600', color: C.fg },
  body: { fontSize: 15, color: C.fg, lineHeight: 22 },
  small: { fontSize: 13, color: C.fg, lineHeight: 19 },
  muted: { fontSize: 13, color: C.muted, lineHeight: 19 },
  xs: { fontSize: 12, color: C.muted },
  sec: { fontSize: 12, fontWeight: '700', color: C.muted, letterSpacing: 1, textTransform: 'uppercase' },
  big: { fontSize: 32, fontFamily: F.display, color: C.fg, fontVariant: ['tabular-nums'] },
});

/* ---------- 레이아웃 ---------- */
export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [styles.card, pressed && { borderColor: C.primary }, style]} accessibilityRole="button">
        {children}
      </Pressable>
    );
  }
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Row({ children, style, between }: { children: ReactNode; style?: StyleProp<ViewStyle>; between?: boolean }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: S.sm }, between && { justifyContent: 'space-between' }, style]}>{children}</View>;
}

/* ---------- 버튼 ---------- */
export function Button({ label, onPress, kind = 'primary', disabled, small }: { label: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'danger' | 'light'; disabled?: boolean; small?: boolean }) {
  const k = btnKinds[kind];
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.btn, small && styles.btnSm, k.box, pressed && kind === 'primary' && { backgroundColor: C.primaryPress }, pressed && kind !== 'primary' && { borderColor: C.primary }, disabled && { opacity: 0.45 }]}>
      <Text style={[styles.btnText, small && { fontSize: 13 }, k.text]}>{label}</Text>
    </Pressable>
  );
}
const btnKinds = {
  primary: { box: { backgroundColor: C.primary }, text: { color: '#fff' } },
  ghost: { box: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.line }, text: { color: C.fg } },
  danger: { box: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.line }, text: { color: C.red } },
  light: { box: { backgroundColor: '#fff', alignSelf: 'flex-start' as const }, text: { color: C.navy } },
};

/* ---------- 상태 표시 ---------- */
const toneColors: Record<Tone, { bg: string; fg: string }> = {
  amber: { bg: C.amberTint, fg: C.amber },
  blue: { bg: C.tint, fg: C.primary },
  green: { bg: C.greenTint, fg: C.green },
  grey: { bg: C.bg, fg: C.muted },
  red: { bg: C.redTint, fg: C.red },
};
export function Pill({ status, label, tone }: { status?: Status; label?: string; tone?: Tone }) {
  const { t: tr } = useStore();
  const t = toneColors[tone ?? STATUS[status!].tone];
  return (
    <View style={[styles.pill, { backgroundColor: t.bg }]}>
      <Text style={{ color: t.fg, fontSize: 12, fontWeight: '600' }}>{label ?? tr(`status.${status!}` as Key)}</Text>
    </View>
  );
}

/** 진행 단계 1~5: 지난 단계는 체크, 현재 단계는 채운 원, 남은 단계는 번호 */
export function Progress({ status }: { status: Status }) {
  const { t } = useStore();
  const s = STATUS[status].step;
  if (!s) return null;
  const labels = Array.from({ length: STEP_COUNT }, (_, i) => t(`step.${i}` as Key));
  const done = status === 'completed';
  const on = done ? C.green : C.primary;
  return (
    <View style={{ flexDirection: 'row' }} accessibilityLabel={`${s}/${STEP_COUNT} ${labels[s - 1]}`}>
      {labels.map((l, i) => {
        const past = i < s - 1 || done;
        const cur = i === s - 1 && !done;
        return (
          <View key={i} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' }}>
              <View style={{ flex: 1, height: 2, backgroundColor: i === 0 ? 'transparent' : i <= s - 1 ? on : C.line }} />
              <View style={[styles.step, past || cur ? { backgroundColor: on, borderColor: on } : null]}>
                <Text style={{ fontSize: 11, fontWeight: '600', color: past || cur ? '#fff' : C.muted }}>{past ? '✓' : String(i + 1)}</Text>
              </View>
              <View style={{ flex: 1, height: 2, backgroundColor: i === STEP_COUNT - 1 ? 'transparent' : i < s - 1 || done ? on : C.line }} />
            </View>
            <Text numberOfLines={1} style={{ fontSize: 11, color: cur ? on : past ? C.fg : C.muted, fontWeight: cur ? '600' : '400' }}>{l}</Text>
          </View>
        );
      })}
    </View>
  );
}

/** 상세 화면 위쪽 큰 집 사진 (사진이 있을 때만) */
export function HouseBanner({ uri }: { uri?: string }) {
  if (!uri) return null;
  return <ExpoImage source={{ uri }} style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: R.card, backgroundColor: C.tint }} contentFit="cover" transition={150} />;
}

/** 집 사진 (없으면 집 아이콘) */
export function HouseThumb({ uri, size = 76 }: { uri?: string; size?: number }) {
  return (
    <View style={[styles.thumb, { width: size, height: size }]}>
      {uri ? <ExpoImage source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} /> : <Icon name={ICONS.home} color={C.primary} size={size * 0.38} />}
    </View>
  );
}

/** 별 5개. 0.5 단위로 반 별까지 보여요 (4.7 → ★★★★½, 2026-12-23 YC). 글자 안에 넣지 말고 Row 안에 두세요. */
export function Stars({ n, size = 13 }: { n: number; size?: number }) {
  const half = Math.round(n * 2) / 2;
  return (
    <View style={{ flexDirection: 'row' }} accessibilityLabel={`${n} / 5`}>
      {[0, 1, 2, 3, 4].map(i => {
        const fill = half >= i + 1 ? 1 : half >= i + 0.5 ? 0.5 : 0;
        return (
          <View key={i} style={{ marginRight: 1 }}>
            <Text style={{ fontSize: size, color: C.line }}>★</Text>
            {fill > 0 && (
              <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: fill === 1 ? '100%' : '50%', overflow: 'hidden' }}>
                <Text style={{ fontSize: size, color: C.star }}>★</Text>
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

export function Callout({ children, tone = 'blue', icon = ICONS.info }: { children: ReactNode; tone?: 'blue' | 'green' | 'amber' | 'red'; icon?: SymbolName }) {
  const map = { blue: [C.tint, C.primary], green: [C.greenTint, C.green], amber: [C.amberTint, C.amber], red: [C.redTint, C.red] } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={[styles.callout, { backgroundColor: bg }]}>
      <Icon name={icon} color={fg} size={18} />
      <View style={{ flex: 1 }}>{typeof children === 'string' ? <T v="small">{children}</T> : children}</View>
    </View>
  );
}

export function KV({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <View style={{ gap: 6 }}>
      {rows.map(([k, v]) => (
        <View key={k} style={{ flexDirection: 'row', gap: 14 }}>
          <Text style={{ width: 72, color: C.muted, fontSize: 14 }}>{k}</Text>
          <View style={{ flex: 1 }}>{typeof v === 'string' ? <T v="body" style={{ fontSize: 14 }}>{v}</T> : v}</View>
        </View>
      ))}
    </View>
  );
}

/* ---------- 도메인 컴포넌트 ---------- */
export function Avatar({ m }: { m: Mate }) {
  return (
    <View style={[styles.avatar, { backgroundColor: m.color }]}>
      <Text style={{ color: '#fff', fontWeight: '700' }}>{m.name.split(' ').map(w => w[0]).join('')}</Text>
    </View>
  );
}

/** pref: 의뢰인이 원하는 언어들. 이 Mate가 그중 하는 언어를 강조 표시 */
/** 약속 지킴률: "약속 지킴 98% (49/50)". 100%는 초록, 90% 아래는 빨간 글씨 */
function PromiseLine({ m }: { m: Mate }) {
  const { t } = useStore();
  const r = promiseRate(m);
  if (!r) return null;
  return <T v="small" style={{ color: r.pct === 100 ? C.green : r.pct >= 90 ? C.muted : C.red }}>{t('rel.rate', { pct: r.pct, kept: r.kept, total: r.total })}</T>;
}

export function MateCard({ m, action, pref }: { m: Mate; action?: ReactNode; pref?: SpokenId[] }) {
  const match = (pref ?? []).filter(l => m.langs.includes(l));
  const { t, lang } = useStore();
  const st = useSpokenT();
  return (
    <Card>
      <Row>
        <Avatar m={m} />
        <View style={{ flex: 1, gap: 2 }}>
          <T v="title">{m.name}</T>
          {/* 언어는 아래 줄에 따로 보여서 {langs} 자리는 비웁니다 */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Stars n={m.rating} />
            <T v="muted">{t('mate.stats', { rating: m.rating, done: m.done, langs: '' }).replace(/[\s·]+$/, '')}</T>
          </View>
          {m.langs.length > 0 && <T v="small">🗣 {spokenList(m.langs)}</T>}
          <PromiseLine m={m} />
        </View>
      </Row>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {isTopMate(m) && (
          <View style={[styles.badge, { backgroundColor: C.star }]}><Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>🏅 {t('badge.top')}</Text></View>
        )}
        {match.length > 0 && (
          <View style={[styles.badge, { backgroundColor: C.primary }]}><Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>{st('speaks', { lang: prefList(match) })}</Text></View>
        )}
        {m.badges.map(b => (
          <View key={b} style={styles.badge}><Text style={{ color: C.green, fontSize: 11, fontWeight: '600' }}>✓ {t(`badge.${b}` as Key)}</Text></View>
        ))}
      </View>
      <T v="muted">{(m.bio as Partial<Record<string, string>>)[lang] ?? m.bio.en}</T>
      {action}
    </Card>
  );
}

export function JobSummary({ job, onPress, mateView }: { job: Job; onPress: () => void; mateView?: boolean }) {
  const { t, fmtDate, hasUnread, payoutOf } = useStore();
  const tier = tierOf(job.tier);
  const tierName = t(`tier.${tier.id}` as Key);
  const hint = mateView ? null
    : job.status === 'open' && job.applicants.length ? t('hint.applied', { n: job.applicants.length })
    : ['open', 'assigned', 'checked_in', 'reported'].includes(job.status) ? t(`hint.${job.status}` as Key) : null;
  return (
    <Card onPress={onPress}>
      <Row between>
        <Row>
          <Pill status={job.status} />
          {hasUnread(job) && <Pill tone="red" label={t('chat.new')} />}
          {!!job.boost && job.status === 'open' && <Pill tone="amber" label={t('boost.pill', { amount: money(job.boost) })} />}
        </Row>
        {mateView
          ? <T v="muted"><Text style={{ color: C.fg, fontWeight: '700' }}>{money(payoutOf(job))}</Text>{job.km != null ? ` · ${job.km}km` : ''}</T>
          : <T v="muted">{tierName} · {money(jobPrice(job))}</T>}
      </Row>
      <Row style={{ gap: S.md, alignItems: 'center' }}>
        <HouseThumb uri={job.photo} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.addr} numberOfLines={2}>{job.address}</Text>
          <T v="muted" numberOfLines={1}>{job.suburb}</T>
          {job.rent > 0 && <Text style={{ color: C.primary, fontSize: 14, fontWeight: '600' }}>{t('perWeek', { amount: money(job.rent) })}</Text>}
          {mateView && <T v="xs" numberOfLines={1}>{job.mine ? t('jobs.mine') : ''}{job.requester} · {tierName}</T>}
        </View>
      </Row>
      <View style={{ height: 1, backgroundColor: C.line }} />
      <Row between>
        <Row style={{ gap: 6 }}><Icon name={ICONS.cal} color={C.primary} size={16} /><T v="small">{fmtDate(job.date)}</T></Row>
        <Row style={{ gap: 6 }}><Icon name={ICONS.clock} color={C.primary} size={16} /><T v="small">{job.time}</T></Row>
      </Row>
      {!mateView && <Progress status={job.status} />}
      {hint && (
        <View style={styles.hint}>
          <Icon name={ICONS.people} color={C.primary} size={16} />
          <T v="small" style={{ flex: 1, color: C.fg }}>{hint}</T>
        </View>
      )}
    </Card>
  );
}

export function PhotoTile({ p, onRemove }: { p: Photo; onRemove?: () => void }) {
  const { t } = useStore();
  return (
    <View style={styles.ph}>
      {p.uri ? <Image source={{ uri: p.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : <Icon name={ICONS.camera} color={C.primary} size={28} />}
      <View style={styles.phLabel}><Text style={{ color: '#fff', fontSize: 10, fontWeight: '600' }}>{p.label}</Text></View>
      {onRemove && (
        <Pressable onPress={onRemove} style={styles.phRemove} accessibilityLabel={t('removePhoto')}>
          <Text style={{ color: '#fff', fontSize: 13 }}>×</Text>
        </Pressable>
      )}
    </View>
  );
}

export function PhotoGrid({ photos, onRemove }: { photos: Photo[]; onRemove?: (i: number) => void }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {photos.map((p, i) => (
        <View key={i} style={{ width: '32%' }}>
          <PhotoTile p={p} onRemove={onRemove ? () => onRemove(i) : undefined} />
        </View>
      ))}
    </View>
  );
}

/** 공간·항목 이름. 예: 'bedroom-2' → "Bedroom 2", 'kitchen' → "Kitchen", 'mould' → "Mould & leaks" */
/** 체크인 위치 문구: 서버가 잰 거리가 있으면 사용자 언어로, 없으면 저장된 메모 그대로 */
export function checkinText(c: NonNullable<Job['checkIn']>, t: TFn) {
  return c.distanceM != null ? t('checkin.distance', { m: c.distanceM }) : c.note;
}

export function areaLabel(id: string, t: TFn) {
  const kind = roomKind(id);
  if (!kind) return t(`check.${id}` as Key);
  const n = roomNum(id);
  const numbered = kind === 'bedroom' || kind === 'bathroom' || n > 1;
  return t(`room.${kind}` as Key) + (MULTI_ROOMS.includes(kind) && numbered && n ? ` ${n}` : '');
}

function ScoreBar({ label, v, note, first, children }: { label: string; v: number; note?: string; first?: boolean; children?: ReactNode }) {
  const color = v <= 2 ? C.red : v === 3 ? C.amber : C.primary;
  return (
    <View style={{ paddingVertical: 10, gap: 6, borderTopWidth: first ? 0 : 1, borderTopColor: C.line }}>
      <Row between><T v="small" style={{ fontWeight: '600' }}>{label}</T><T v="small">{v}/5</T></Row>
      <View style={{ height: 6, borderRadius: 6, backgroundColor: C.bg, overflow: 'hidden' }}>
        <View style={{ width: `${(v / 5) * 100}%`, height: '100%', backgroundColor: color }} />
      </View>
      {!!note && <T v="muted">{note}</T>}
      {children}
    </View>
  );
}

/** 예전 리포트 (방별 체크리스트 이전). 새 리포트는 report-view.tsx */
export function LegacyReportView({ job }: { job: Job }) {
  const { t } = useStore();
  const r = job.report!;
  const ids = Object.keys(r.scores);
  const vals = Object.values(r.scores);
  const avg = vals.reduce((a, b) => a + b, 0) / (vals.length || 1);
  const rooms = sortRooms(ids.filter(id => roomKind(id)));
  const checks = ids.filter(id => !roomKind(id));
  const photosOf = (id: string) => r.photos.filter(p => p.area === id);
  const other = r.photos.filter(p => !p.area || !rooms.includes(p.area));
  return (
    <Card>
      <Row between>
        <View style={{ gap: 2 }}>
          <T v="sec">{t('report.title')}</T>
          <T v="xs">{t('report.times', { checkin: job.checkIn?.time ?? '-', submitted: r.submittedAt })}</T>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <T v="big">{avg.toFixed(1)}</T>
          <T v="xs">{t('report.overall')}</T>
        </View>
      </Row>
      <T v="xs">{t('report.scale')}</T>
      <T v="small">{r.summary}</T>
      {r.video && (
        <View style={{ gap: 6 }}>
          <T v="sec">{t('video.title')}</T>
          <VideoBox video={r.video} />
        </View>
      )}
      {r.appLink === APP_LINK_DIRECT ? (
        <Callout tone="green" icon={ICONS.shield}>
          <T v="small" style={{ fontWeight: '700' }}>{t('report.linkDirectTitle')}</T>
          <T v="small">{t('report.linkDirect')}</T>
        </Callout>
      ) : !!r.appLink && (
        <Callout tone="green" icon={ICONS.shield}>
          <T v="small" style={{ fontWeight: '700' }}>{t('report.link')}</T>
          <T v="small">{r.appLink}</T>
        </Callout>
      )}
      {rooms.length > 0 && (
        <View>
          <T v="sec">{t('report.rooms')}</T>
          {rooms.map((id, i) => (
            <ScoreBar key={id} first={i === 0} label={areaLabel(id, t)} v={r.scores[id]} note={r.notes[id]}>
              {photosOf(id).length > 0 && <PhotoGrid photos={photosOf(id)} />}
            </ScoreBar>
          ))}
        </View>
      )}
      {checks.length > 0 && (
        <View>
          <T v="sec">{t('report.property')}</T>
          {checks.filter(isPropertyCheck).concat(checks.filter(id => !isPropertyCheck(id))).map((id, i) => (
            <ScoreBar key={id} first={i === 0} label={areaLabel(id, t)} v={r.scores[id]} note={r.notes[id]} />
          ))}
        </View>
      )}
      {other.length > 0 && (
        <>
          <T v="sec">{rooms.some(id => photosOf(id).length) ? t('report.otherPhotos') : t('report.photos', { n: other.length })}</T>
          <PhotoGrid photos={other} />
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, borderRadius: R.card, padding: S.lg, gap: S.md },
  btn: { borderRadius: 12, paddingVertical: 14, paddingHorizontal: 16, alignItems: 'center' },
  btnSm: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10, alignSelf: 'flex-start' },
  btnText: { fontSize: 15, fontWeight: '600' },
  pill: { alignSelf: 'flex-start', borderRadius: R.pill, paddingHorizontal: 9, paddingVertical: 3 },
  callout: { flexDirection: 'row', gap: 10, borderRadius: 12, padding: 12, alignItems: 'flex-start' },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  badge: { backgroundColor: C.greenTint, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2 },
  ph: { aspectRatio: 1, borderRadius: 8, overflow: 'hidden', backgroundColor: C.tint, alignItems: 'center', justifyContent: 'center' },
  phLabel: { position: 'absolute', left: 6, bottom: 6, backgroundColor: 'rgba(20,32,28,0.72)', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 1 },
  step: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: C.line, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' },
  thumb: { borderRadius: 14, overflow: 'hidden', backgroundColor: C.tint, alignItems: 'center', justifyContent: 'center' },
  addr: { fontFamily: F.display, fontSize: 18, color: C.fg, letterSpacing: -0.2 },
  hint: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: C.tint, borderRadius: 10, padding: 10 },
  phRemove: { position: 'absolute', top: 4, right: 4, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(20,32,28,0.72)', alignItems: 'center', justifyContent: 'center' },
});
