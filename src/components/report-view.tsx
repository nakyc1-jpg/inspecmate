// 고객용 리포트 화면. 방별 체크리스트(리포트 v2)는 문제점 → 공간별 점수 → 세부 항목 순서로 보여주고,
// 예전 리포트(checklist 없음)는 예전 화면(LegacyReportView) 그대로 보여줍니다.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { C } from '@/constants/theme';
import {
  NA, NOT_CHECKED, isIsoDate, PRIORITY_ITEMS, TEMPLATES, allSections, autoNA, checkRate, isBad, issuesOf, prioritiesFor, keyOf, kindOf, roomNo,
  type Answer, type ItemDef, type Sev,
} from '@/lib/checklist';
import { APP_LINK_DIRECT, type Job } from '@/lib/domain';
import { formatFullDate, type Key, type Lang, type TFn } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import { Callout, Card, ICONS, LegacyReportView, PhotoGrid, Pill, Row, T } from './ui';
import { VideoBox } from './video';

/* ---------- 문구 도우미 (Mate 작성 화면도 씀) ---------- */
/** 공간 이름. 예: 'bedroom-2' → "Bedroom 2", 'property' → "Whole property & area" */
export function sectionLabel(id: string, t: TFn) {
  const n = roomNo(id);
  return t(`room.${kindOf(id)}` as Key) + (n ? ` ${n}` : '');
}
export const itemLabel = (def: ItemDef, t: TFn) => t(`item.${def.id}` as Key);
/** 답 코드 → 화면 문구 */
export function answerText(def: ItemDef, a: string, t: TFn) {
  if (a === NOT_CHECKED || a === NA) return t(`ans.${a}` as Key);
  if (def.type === 'level') return t(`scale.${def.scale}.${a}` as Key);
  if (def.type === 'choice') return t(`opt.${a}` as Key);
  return t(`ans.${a}` as Key);
}
export function answerFull(def: ItemDef, x: Answer, t: TFn, lang?: Lang) {
  if (x.a === 'TEXT') {
    // 날짜 항목: 'YYYY-MM-DD' → "2027년 1월 15일", 'NOW' → "바로 입주 가능" (예전 리포트의 직접 입력 글은 그대로)
    if (def.type === 'date' && x.v === 'NOW') return t('ck.dateNow');
    if (def.type === 'date' && isIsoDate(x.v) && lang) return formatFullDate(x.v!, lang);
    // 예전 리포트의 도보 시간 숫자 입력 (예: "10") → "10분"
    if (def.id === 'transport' && /^\s*\d{1,3}\s*$/.test(x.v ?? '')) return t('ck.walkMin', { n: x.v!.trim() });
    return x.v ?? '';
  }
  const s = answerText(def, x.a, t);
  return x.a === NOT_CHECKED && x.why ? `${s} · ${t(`why.${x.why}` as Key)}` : s;
}
export const SEV_TONE: Record<Sev, 'red' | 'amber' | 'grey'> = { check: 'red', caution: 'amber', info: 'grey' };

/** 매물 정보 한 줄. 예: "Apartment · 2 bed · 1 bath · 1 car" (예전 의뢰는 null) */
export function factsLine(job: Job, t: TFn) {
  if (!job.propertyType) return null;
  return [
    t(`ptype.${job.propertyType}` as Key),
    job.bedrooms != null ? t('facts.bed', { n: job.bedrooms }) : '',
    job.bathrooms != null ? t('facts.bath', { n: job.bathrooms }) : '',
    job.parking != null ? t('facts.car', { n: job.parking }) : '',
  ].filter(Boolean).join(' · ');
}
/** 거주 인원: '성인 2명 · 아이 1명' (입력 안 했으면 null) */
export function occupantsLine(job: Job, t: TFn) {
  if (!job.adults && !job.children) return null;
  return t('occ.line', { adults: job.adults ?? 0, children: job.children ?? 0 });
}
export const prioLine = (job: Job, t: TFn) =>
  prioritiesFor(job.tier, job.priorities).map(p => t(`prio.${p}` as Key)).join(', ');

/* ---------- 고객용 리포트 ---------- */
export function ReportView({ job }: { job: Job }) {
  if (!job.report?.checklist) return <LegacyReportView job={job} />;
  return <ChecklistReport job={job} />;
}

function ChecklistReport({ job }: { job: Job }) {
  const { t, lang } = useStore();
  const r = job.report!;
  const c = r.checklist!;
  const [openRoom, setOpenRoom] = useState<string | null>(null);
  const rooms = c.rooms;
  const scored = rooms.map(id => r.scores[id]).filter((n): n is number => !!n);
  const avg = scored.reduce((a, b) => a + b, 0) / (scored.length || 1);
  const rate = checkRate(c);
  const issues = issuesOf(c.items, rooms);
  const issuePhotos = (key: string) => r.photos.filter(p => p.item === key);
  const roomPhotos = (id: string) => r.photos.filter(p => p.area === id && !p.item);
  const known = new Set(allSections(rooms));
  const other = r.photos.filter(p => !p.item && (!p.area || !known.has(p.area)));
  const priorities = prioritiesFor(c.tier, c.priorities ?? job.priorities);

  return (
    <Card>
      <Row between style={{ alignItems: 'flex-start' }}>
        <View style={{ gap: 2, flex: 1 }}>
          <T v="sec">{t('report.title')}</T>
          <T v="xs">{t('report.times', { checkin: job.checkIn?.time ?? '-', submitted: r.submittedAt })}</T>
          <T v="xs">{t('rv.stats', { issues: issues.length, photos: r.photos.filter(p => p.uri).length })}</T>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <T v="big">{avg.toFixed(1)}</T>
          <T v="xs">{t('report.overall')}</T>
        </View>
      </Row>
      <Meter pct={rate.pct} label={t('rv.checked', { pct: rate.pct })} />

      {/* 1. 확인할 문제점 (점수가 높아도 항상 먼저) */}
      <View style={{ gap: 8 }}>
        <T v="sec">{t('rv.issues')}{issues.length ? ` (${issues.length})` : ''}</T>
        {issues.length === 0 && <Callout tone="green" icon={ICONS.check}>{t('rv.noIssues')}</Callout>}
        {issues.map(({ key, room, def, answer }) => (
          <View key={key} style={{ gap: 6, borderWidth: 1, borderColor: answer.sev === 'check' ? C.red : C.line, borderRadius: 12, padding: 12 }}>
            <Row style={{ flexWrap: 'wrap' }}>
              <Pill tone={SEV_TONE[answer.sev ?? 'info']} label={t(`sev.${answer.sev ?? 'info'}` as Key)} />
              <T v="xs">{sectionLabel(room, t)}</T>
            </Row>
            <T v="small" style={{ fontWeight: '700' }}>{itemLabel(def, t)} · {answerText(def, answer.a, t)}</T>
            {!!answer.note && <T v="small">{answer.note}</T>}
            {issuePhotos(key).length > 0 && <PhotoGrid photos={issuePhotos(key)} />}
          </View>
        ))}
      </View>

      {!!c.pros && (
        <View style={{ gap: 4 }}>
          <T v="sec">{t('rv.pros')}</T>
          <T v="small">{c.pros}</T>
        </View>
      )}

      {/* 2. 요청하신 것 */}
      {(!!job.notes || priorities.length > 0) && (
        <View style={{ gap: 8 }}>
          <T v="sec">{t('rv.requests')}</T>
          {!!job.notes && (
            <View style={{ gap: 4, backgroundColor: C.bg, borderRadius: 10, padding: 10 }}>
              <T v="xs">“{job.notes}”</T>
              {c.request && (
                <Row style={{ alignItems: 'flex-start' }}>
                  <Pill tone={c.request.status === 'DONE' ? 'green' : c.request.status === 'PARTIAL' ? 'amber' : 'grey'} label={t(`req.${c.request.status}` as Key)} />
                  <T v="small" style={{ flex: 1 }}>{c.request.answer || ''}</T>
                </Row>
              )}
            </View>
          )}
          {priorities.map(p => {
            const rows = allSections(rooms).flatMap(room => (TEMPLATES[kindOf(room)] ?? [])
              .filter(def => PRIORITY_ITEMS[p].includes(`${kindOf(room)}.${def.id}`))
              .map(def => ({ room, def, x: c.items[keyOf(room, def.id)] }))
              .filter(({ room, def, x }) => x && !autoNA(room, def, c.items)));
            return (
              <View key={p} style={{ gap: 2 }}>
                <T v="small" style={{ fontWeight: '700' }}>{t(`prio.${p}` as Key)}</T>
                {rows.length === 0 && <T v="xs">{t('rv.noAnswer')}</T>}
                {rows.map(({ room, def, x }) => (
                  <T key={room + def.id} v="xs" style={{ color: isBad(def, x!.a) ? C.red : C.muted }}>
                    {sectionLabel(room, t)} · {itemLabel(def, t)}: {answerFull(def, x!, t, lang)}
                  </T>
                ))}
              </View>
            );
          })}
        </View>
      )}

      {/* 3. 공간별 점수 → 누르면 세부 체크리스트 */}
      <View>
        <T v="sec">{t('rv.rooms')}</T>
        <T v="xs" style={{ marginTop: 2 }}>{t('rv.tapDetails')}</T>
        {rooms.map((id, i) => {
          const open = openRoom === id;
          const n = issues.filter(x => x.room === id).length;
          return (
            <View key={id} style={{ borderTopWidth: i === 0 ? 0 : 1, borderTopColor: C.line }}>
              <Pressable onPress={() => setOpenRoom(open ? null : id)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={{ paddingVertical: 10, gap: 6 }}>
                <Row between>
                  <Row>
                    <T v="small" style={styles.head}>{sectionLabel(id, t)}</T>
                    {n > 0 && <Pill tone="red" label={`! ${n}`} />}
                  </Row>
                  <T v="small">{r.scores[id] ? `${r.scores[id]}/5` : '–'}  {open ? '▴' : '▾'}</T>
                </Row>
                <Bar v={r.scores[id] ?? 0} />
              </Pressable>
              {open && (
                <View style={{ gap: 8, paddingBottom: 12 }}>
                  <ItemList room={id} items={c.items} />
                  {!!r.notes[id] && <T v="muted">{r.notes[id]}</T>}
                  {roomPhotos(id).length > 0 && <PhotoGrid photos={roomPhotos(id)} />}
                </View>
              )}
            </View>
          );
        })}
      </View>

      {/* 4. 집 전체·주변 (제목은 공간 이름처럼 굵게, 2026-12-18 YC) */}
      <View style={styles.fixedSec}>
        <T v="small" style={styles.head}>{t('room.property')}</T>
        <ItemList room="property" items={c.items} />
        {roomPhotos('property').length > 0 && <PhotoGrid photos={roomPhotos('property')} />}
      </View>

      {/* 5. 중개인 확인 사항 */}
      <View style={styles.fixedSec}>
        <T v="small" style={styles.head}>{t('room.agent')}</T>
        <T v="xs">{t('rv.agentHint')}</T>
        <ItemList room="agent" items={c.items} />
      </View>

      {/* 6. Mate 총평, 영상, 신청 링크 */}
      <View style={{ gap: 4 }}>
        <T v="sec">{t('rv.summary')}</T>
        <T v="small">{r.summary}</T>
      </View>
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
      {other.length > 0 && (
        <>
          <T v="sec">{t('report.otherPhotos')}</T>
          <PhotoGrid photos={other} />
        </>
      )}
      {!!c.photoReason && <T v="xs">{t('rv.photoReason', { why: t(`why.${c.photoReason}` as Key) })}</T>}
      <T v="xs" style={{ borderTopWidth: 1, borderTopColor: C.line, paddingTop: 10 }}>{t('rv.disclaimer')}</T>
    </Card>
  );
}

/** 한 공간의 답한 항목들 (문제 답은 빨간색, 미확인은 회색) */
function ItemList({ room, items }: { room: string; items: Record<string, Answer> }) {
  const { t, lang } = useStore();
  const rows = (TEMPLATES[kindOf(room)] ?? [])
    .map(def => ({ def, x: items[keyOf(room, def.id)] }))
    .filter(({ def, x }) => x && x.a !== NA && !autoNA(room, def, items));
  if (!rows.length) return <T v="xs">{t('rv.noAnswer')}</T>;
  return (
    <View style={{ gap: 6 }}>
      {rows.map(({ def, x }) => {
        const bad = isBad(def, x!.a);
        const muted = x!.a === NOT_CHECKED;
        return (
          <View key={def.id} style={{ gap: 2 }}>
            <Row between style={{ alignItems: 'flex-start' }}>
              <T v="small" style={{ flex: 1, color: C.muted }}>{itemLabel(def, t)}</T>
              <T v="small" style={{ flex: 1, textAlign: 'right', fontWeight: bad ? '700' : '500', color: bad ? C.red : muted ? C.muted : C.fg }}>
                {bad ? '! ' : ''}{answerFull(def, x!, t, lang)}
              </T>
            </Row>
            {!!x!.note && !bad && <T v="xs">{x!.note}</T>}
          </View>
        );
      })}
    </View>
  );
}

function Bar({ v }: { v: number }) {
  const color = v <= 2 ? C.red : v === 3 ? C.amber : C.primary;
  return (
    <View style={{ height: 6, borderRadius: 6, backgroundColor: C.bg, overflow: 'hidden' }}>
      <View style={{ width: `${(v / 5) * 100}%`, height: '100%', backgroundColor: color }} />
    </View>
  );
}

/** 진행률·확인율 막대 */
export function Meter({ pct, label }: { pct: number; label: string }) {
  return (
    <View style={{ gap: 4 }} accessibilityLabel={label}>
      <T v="xs" style={{ color: C.fg, fontWeight: '600' }}>{label}</T>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: C.tint, overflow: 'hidden' }}>
        <View style={{ width: `${Math.max(0, Math.min(100, pct))}%`, height: '100%', backgroundColor: C.primary }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  /** 공간 이름·집 전체·중개인 확인 사항 제목: 모두 같은 굵은 글씨 */
  head: { fontSize: 14, fontWeight: '700', color: C.fg },
  fixedSec: { gap: 6, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 10 },
});
