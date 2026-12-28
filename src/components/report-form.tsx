// Mate 리포트 작성 (방별 체크리스트, 리포트 v2)
// * 공간을 하나씩 펼쳐서 항목마다 버튼 하나. 처음엔 아무것도 선택돼 있지 않아요.
// * 공간 점수(1~5)는 항목을 다 본 뒤 맨 아래에서 매겨요.
// * 문제 답은 자동으로 "주요 문제점"이 되고, 중요도와 사진(사진으로 안 보이는 항목은 제외)이 필요해요.
// * 작성 내용은 휴대폰에 자동 임시 저장되어, 앱을 껐다 켜거나 인터넷이 끊겨도 이어서 쓸 수 있어요.
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { C } from '@/constants/theme';
import { authStorage } from '@/lib/auth-storage';
import {
  ADDABLE, CHECKLIST_VERSION, FIXED_SECTIONS, MIN_PHOTOS, NA, NOT_CHECKED, NUMBERED, PHOTO_REASONS, SEVS, SHOTS, TEMPLATES, WHY,
  allSections, answered, autoNA, isIsoDate, defaultRooms, isBad, isPriority, isRequired, isVisible, issuesOf, keyOf, kindOf, needsPhoto, nextSectionId,
  okAnswer, optionsOf, prioritiesFor, priorityItemSet, sectionStatus, sortSections,
  type Answer, type Checklist, type ItemDef, type ReqStatus, type SectionKind,
} from '@/lib/checklist';
import { APP_LINK_DIRECT, VIDEO, filmingRefused, hasVideo, nowTime, type Job, type Photo, type ReportVideo } from '@/lib/domain';
import type { Key } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import { Chip, Field, ScorePicker } from './form';
import { Meter, itemLabel, sectionLabel } from './report-view';
import { Button, Callout, Card, ICONS, PhotoGrid, Pill, Row, T } from './ui';
import { DateField } from './date-field';
import { VideoBox, fmtLen } from './video';

interface Draft {
  rooms: string[];
  scores: Record<string, number>;
  notes: Record<string, string>;
  items: Record<string, Answer>;
  photos: Photo[];
  summary: string;
  pros: string;
  appLink: string;
  video?: ReportVideo;
  request: { status?: ReqStatus; answer: string };
  photoReason?: string;
}

const draftKey = (jobId: string) => `inspecto.reportDraft.${jobId}`;
function loadDraft(jobId: string): Draft | null {
  try {
    const raw = authStorage?.getItem(draftKey(jobId));
    const d = raw ? (JSON.parse(raw) as Draft) : null;
    return d && Array.isArray(d.rooms) && d.items ? d : null;
  } catch { return null; }
}
const newDraft = (job: Job): Draft => ({
  rooms: defaultRooms(job), scores: {}, notes: {}, items: {}, photos: [], summary: '', pros: '', appLink: APP_LINK_DIRECT, request: { answer: '' },
});

export function ReportForm({ job }: { job: Job }) {
  const { live, submitReport, showToast, t } = useStore();
  const tier = job.tier;
  const jobPrio = useMemo(() => prioritiesFor(tier, job.priorities), [tier, job.priorities]);
  const prio = useMemo(() => priorityItemSet(jobPrio), [jobPrio]);
  const saved = useRef(loadDraft(job.id));
  const [d, setD] = useState<Draft>(() => saved.current ?? newDraft(job));
  const [open, setOpen] = useState<string | null>(() => d.rooms[0] ?? 'property');
  const [more, setMore] = useState<Record<string, boolean>>({});
  const [guide, setGuide] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  // 중개인이 촬영을 거부했으면 사진·영상 없이 체크리스트와 메모로 제출할 수 있어요
  const noFilming = filmingRefused(job);
  const needVideo = hasVideo(tier) && !noFilming;
  const sections = allSections(d.rooms);
  const firstSave = useRef(true);

  // 자동 임시 저장 (휴대폰 안에만. 제출하면 지워요)
  useEffect(() => {
    if (firstSave.current) { firstSave.current = false; if (!saved.current) return; }
    const h = setTimeout(() => {
      try { authStorage?.setItem(draftKey(job.id), JSON.stringify(d)); setSavedAt(nowTime()); } catch {}
    }, 600);
    return () => clearTimeout(h);
  }, [d, job.id]);

  const up = (f: (x: Draft) => Draft) => setD(f);
  function setAnswer(key: string, def: ItemDef, x: Answer | null) {
    up(s => {
      const items = { ...s.items };
      if (x) items[key] = x; else delete items[key];
      // 문제 답이 아니게 되면 그 문제 사진은 뺍니다
      const photos = x && isBad(def, x.a) ? s.photos : s.photos.filter(p => p.item !== key);
      return { ...s, items, photos };
    });
  }

  function addRoom(kind: SectionKind) {
    const id = nextSectionId(d.rooms, kind);
    up(s => ({ ...s, rooms: sortSections([...s.rooms, id]) }));
    setOpen(id);
  }
  function removeRoom(id: string) {
    up(s => {
      const pre = `${id}.`;
      const items = Object.fromEntries(Object.entries(s.items).filter(([k]) => !k.startsWith(pre)));
      const { [id]: _s, ...scores } = s.scores;
      const { [id]: _n, ...notes } = s.notes;
      return { ...s, rooms: s.rooms.filter(r => r !== id), items, scores, notes, photos: s.photos.filter(p => p.area !== id) };
    });
    setOpen(null);
  }

  /** 사진 찍기(휴대폰은 카메라, 웹은 파일 선택) 또는 앨범에서 여러 장 */
  async function capture(o: { area: string; shot?: string; item?: string; library?: boolean }) {
    const camera = !o.library && Platform.OS !== 'web';
    if (camera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) { showToast(t('video.permission')); return; }
    }
    const res = camera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.6 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: !o.shot && !o.item, quality: 0.6, selectionLimit: 12 });
    if (res.canceled) return;
    addPhotos(o, res.assets.map(a => a.uri));
  }
  function addPhotos(o: { area: string; shot?: string; item?: string }, uris: (string | undefined)[]) {
    const what = o.shot ? t(`shot.${o.shot}` as Key) : o.item ? itemLabel(TEMPLATES[kindOf(o.area)].find(x => keyOf(o.area, x.id) === o.item)!, t) : '';
    up(s => {
      const count = s.photos.filter(p => p.area === o.area).length;
      const label = (i: number) => `${sectionLabel(o.area, t)} · ${what || count + i + 1}`;
      return { ...s, photos: [...s.photos, ...uris.map((uri, i) => ({ uri, area: o.area, shot: o.shot, item: o.item, label: label(i), at: nowTime() }))] };
    });
  }
  const removePhoto = (target: Photo) => up(s => ({ ...s, photos: s.photos.filter(x => x !== target) }));

  /** 워크스루 영상 촬영(camera) 또는 갤러리 선택. 길이·크기를 먼저 확인합니다. */
  async function pickVideo(camera: boolean) {
    const opts: ImagePicker.ImagePickerOptions = {
      mediaTypes: ['videos'],
      videoMaxDuration: VIDEO.MAX_SEC,
      // iOS는 640x480으로 줄여 2~3분 영상도 50MB 안에 들어가게 합니다 (안드로이드는 카메라 설정을 따름).
      videoQuality: ImagePicker.UIImagePickerControllerQualityType.VGA640x480,
      videoExportPreset: ImagePicker.VideoExportPreset.H264_640x480,
    };
    if (camera && Platform.OS !== 'web') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) { showToast(t('video.permission')); return; }
    }
    const res = camera && Platform.OS !== 'web' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (res.canceled || !res.assets[0]) return;
    const a = res.assets[0];
    const sec = await videoSeconds(a.uri, a.duration);
    const max = fmtLen(VIDEO.MAX_SEC);
    // 길이를 못 읽으면(0) 길이 검사는 건너뛰고 크기만 확인합니다.
    if (sec && sec < VIDEO.MIN_SEC) { showToast(t('video.tooShort', { len: fmtLen(sec) })); return; }
    if (sec > VIDEO.MAX_SEC + 2) { showToast(t('video.tooLong', { len: fmtLen(sec), max })); return; }
    if (a.fileSize && a.fileSize > VIDEO.MAX_MB * 1024 * 1024) { showToast(t('video.tooLarge', { mb: String(VIDEO.MAX_MB) })); return; }
    up(s => ({ ...s, video: { uri: a.uri, seconds: sec || undefined, mimeType: a.mimeType ?? undefined, fileName: a.fileName ?? undefined } }));
  }

  /* ---------- 진행 상황·남은 것 ---------- */
  const status = Object.fromEntries(sections.map(id => [id, sectionStatus(id, d.items, tier, prio)]));
  const reqTotal = sections.reduce((n, id) => n + status[id].required, 0) + d.rooms.length;
  const reqDone = sections.reduce((n, id) => n + status[id].done, 0) + d.rooms.filter(id => d.scores[id]).length;
  const issues = issuesOf(d.items, d.rooms);
  const noSev = issues.filter(i => !i.answer.sev).length;
  const noPhoto = noFilming ? 0 : issues.filter(i => needsPhoto(i.def) && !d.photos.some(p => p.item === i.key)).length;
  const photoCount = d.photos.length;
  const photoShort = photoCount < MIN_PHOTOS && !d.photoReason && !noFilming;
  const missing: string[] = [
    ...sections.filter(id => status[id].missing.length).map(id => t('ck.missingRoom', { room: sectionLabel(id, t), n: status[id].missing.length })),
    ...d.rooms.filter(id => !d.scores[id]).map(id => t('ck.missingScore', { room: sectionLabel(id, t) })),
    ...(noSev ? [t('ck.missingSev', { n: noSev })] : []),
    ...(noPhoto ? [t('ck.missingPhoto', { n: noPhoto })] : []),
    ...(photoShort ? [t('ck.missingPhotos', { n: MIN_PHOTOS - photoCount })] : []),
    ...(job.notes && !d.request.status ? [t('ck.missingReq')] : []),
    ...(needVideo && !d.video ? [t('video.needed')] : []),
  ];

  async function submit() {
    setBusy(true);
    if (d.video) setProgress(0);
    const known = new Set(sections);
    // 삭제한 공간, "해당 없음"으로 빠진 항목은 빼고 보냅니다.
    const items = Object.fromEntries(Object.entries(d.items).filter(([k, x]) => {
      const room = k.slice(0, k.indexOf('.'));
      const def = TEMPLATES[kindOf(room)]?.find(v => keyOf(room, v.id) === k);
      return known.has(room) && def && answered(x) && !autoNA(room, def, d.items);
    }));
    const issueKeys = new Set(issuesOf(items, d.rooms).map(i => i.key));
    const photos = d.photos.filter(p => (!p.area || known.has(p.area)) && (!p.item || issueKeys.has(p.item)));
    const checklist: Checklist = {
      v: CHECKLIST_VERSION, tier, rooms: d.rooms, items,
      ...(jobPrio.length ? { priorities: jobPrio } : {}),
      ...(job.notes && d.request.status ? { request: { status: d.request.status, answer: d.request.answer.trim() } } : {}),
      ...(d.pros.trim() ? { pros: d.pros.trim() } : {}),
      ...(photos.length < MIN_PHOTOS && d.photoReason ? { photoReason: d.photoReason } : {}),
    };
    const keep = <V,>(o: Record<string, V>) => Object.fromEntries(Object.entries(o).filter(([k, v]) => d.rooms.includes(k) && v !== ''));
    const ok = await submitReport(job.id, {
      scores: keep(d.scores), notes: keep(d.notes), photos: photos.length ? photos : [{ label: t('form.noPhotos') }],
      summary: d.summary.trim() || t('form.defaultSummary'), appLink: d.appLink.trim(), checklist,
      ...(d.video ? { video: d.video } : {}),
    }, setProgress);
    setBusy(false);
    setProgress(null);
    if (ok) {
      try { authStorage?.removeItem(draftKey(job.id)); } catch {}
      showToast(t('form.submitted'));
    }
  }

  /* ---------- 화면 ---------- */
  const priorities = jobPrio;
  const go = (id: string | null) => setOpen(id);

  return (
    <Card>
      <T v="sec">{t('form.title')}</T>
      <Meter pct={reqTotal ? (reqDone / reqTotal) * 100 : 0} label={t('ck.progress', { done: reqDone, total: reqTotal })} />
      {saved.current && !savedAt && <Callout tone="green" icon={ICONS.check}>{t('ck.restored')}</Callout>}
      {savedAt && <T v="xs">{t('ck.saved', { time: savedAt })}</T>}
      <Callout icon={ICONS.info}>{t('ck.mateRules')}</Callout>

      {(!!job.notes || priorities.length > 0) && (
        <View style={{ gap: 8, borderWidth: 1.5, borderColor: C.primary, borderRadius: 12, padding: 12 }}>
          <T v="title">{t('ck.clientAsks')}</T>
          {!!job.notes && (
            <>
              <T v="small">“{job.notes}”</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {(['DONE', 'PARTIAL', 'NOT_CHECKED'] as ReqStatus[]).map(s => (
                  <Chip key={s} small label={t(`req.${s}` as Key)} on={d.request.status === s} tone={s === 'DONE' ? 'primary' : 'muted'}
                    onPress={() => up(x => ({ ...x, request: { ...x.request, status: x.request.status === s ? undefined : s } }))} />
                ))}
              </View>
              <Field placeholder={t('ck.reqAnswerPh')} value={d.request.answer} onChangeText={v => up(x => ({ ...x, request: { ...x.request, answer: v } }))} style={{ paddingVertical: 8 }} />
            </>
          )}
          {priorities.length > 0 && (
            <>
              <T v="small" style={{ fontWeight: '600' }}>{t('ck.prioTitle')}</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {priorities.map(p => <Pill key={p} tone="blue" label={t(`prio.${p}` as Key)} />)}
              </View>
              <T v="xs">{t('ck.prioHint')}</T>
            </>
          )}
        </View>
      )}

      {sections.map((id, i) => {
        const kind = kindOf(id);
        const st = status[id];
        const fixed = (FIXED_SECTIONS as readonly string[]).includes(id);
        const isOpen = open === id;
        const done = st.missing.length === 0 && (fixed || !!d.scores[id]);
        const left = st.missing.length + (fixed || d.scores[id] ? 0 : 1);
        const defs = TEMPLATES[kind].filter(def => isVisible(def, tier) && !autoNA(id, def, d.items));
        const required = defs.filter(def => isRequired(kind, def, tier, prio));
        const optional = defs.filter(def => !isRequired(kind, def, tier, prio));
        const showMore = more[id] || optional.some(def => d.items[keyOf(id, def.id)]);
        const fillable = required.filter(def => okAnswer(def) && !d.items[keyOf(id, def.id)]);
        const shots = SHOTS[kind] ?? [];
        const areaPhotos = d.photos.filter(p => p.area === id && !p.item);
        const prev = sections[i - 1];
        const next = sections[i + 1];
        return (
          <View key={id} style={{ borderWidth: 1, borderColor: isOpen ? C.primary : C.line, borderRadius: 12, overflow: 'hidden' }}>
            <Pressable onPress={() => go(isOpen ? null : id)} accessibilityRole="button" accessibilityState={{ expanded: isOpen }}
              style={{ padding: 12, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: isOpen ? C.tint : C.surface }}>
              <T v="title" style={{ flex: 1, fontSize: 15 }}>{sectionLabel(id, t)}</T>
              {d.scores[id] ? <T v="xs">{d.scores[id]}/5</T> : null}
              {issues.some(x => x.room === id) && <Pill tone="red" label={`! ${issues.filter(x => x.room === id).length}`} />}
              <Pill tone={done ? 'green' : 'amber'} label={done ? `✓ ${t('ck.done')}` : t('ck.left', { n: left })} />
              <T v="small" style={{ color: C.muted }}>{isOpen ? '▴' : '▾'}</T>
            </Pressable>
            {isOpen && (
              <View style={{ padding: 12, gap: 10 }}>
                {required.map(def => (
                  <ItemRow key={def.id} room={id} def={def} x={d.items[keyOf(id, def.id)]} star={prio.has(`${kind}.${def.id}`)}
                    photos={d.photos.filter(p => p.item === keyOf(id, def.id))} onSet={x => setAnswer(keyOf(id, def.id), def, x)}
                    onPhoto={() => capture({ area: id, item: keyOf(id, def.id) })} onRemovePhoto={removePhoto} />
                ))}
                {fillable.length > 0 && (
                  <Button small kind="ghost" label={`${t('ck.allGood')} (${fillable.length})`}
                    onPress={() => up(x => ({ ...x, items: { ...x.items, ...Object.fromEntries(fillable.map(def => [keyOf(id, def.id), { a: okAnswer(def)! }])) } }))} />
                )}
                {optional.length > 0 && (
                  <Pressable onPress={() => setMore(m => ({ ...m, [id]: !showMore }))} accessibilityRole="button">
                    <T v="small" style={{ color: C.primary, fontWeight: '600' }}>{showMore ? t('ck.less') : t('ck.moreOptional', { n: optional.length })}</T>
                  </Pressable>
                )}
                {showMore && optional.map(def => (
                  <ItemRow key={def.id} room={id} def={def} x={d.items[keyOf(id, def.id)]} optional
                    photos={d.photos.filter(p => p.item === keyOf(id, def.id))} onSet={x => setAnswer(keyOf(id, def.id), def, x)}
                    onPhoto={() => capture({ area: id, item: keyOf(id, def.id) })} onRemovePhoto={removePhoto} />
                ))}

                {(shots.length > 0 || areaPhotos.length > 0) && (
                  <View style={{ gap: 6 }}>
                    <T v="small" style={{ fontWeight: '700' }}>{t('ck.shots')}</T>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                      {shots.map(s => {
                        const has = d.photos.some(p => p.area === id && p.shot === s);
                        return <Chip key={s} small label={`${has ? '✓' : '📷'} ${t(`shot.${s}` as Key)}`} on={has} onPress={() => capture({ area: id, shot: s })} />;
                      })}
                      <Chip small label={t('ck.addFromLibrary')} on={false} onPress={() => capture({ area: id, library: true })} />
                    </View>
                    {areaPhotos.length > 0 && <PhotoGrid photos={areaPhotos} onRemove={j => removePhoto(areaPhotos[j])} />}
                    {!live && shots.some(s => !d.photos.some(p => p.area === id && p.shot === s)) && (
                      <Pressable onPress={() => shots.filter(s => !d.photos.some(p => p.area === id && p.shot === s)).forEach(s => addPhotos({ area: id, shot: s }, [undefined]))}>
                        <T v="xs" style={{ color: C.primary, fontWeight: '600' }}>{t('form.samplePhotos')}</T>
                      </Pressable>
                    )}
                  </View>
                )}
                {id !== 'agent' && (
                  <Field placeholder={t('ck.roomNote')} value={d.notes[id] ?? ''} onChangeText={v => up(x => ({ ...x, notes: { ...x.notes, [id]: v } }))} style={{ paddingVertical: 8 }} />
                )}
                {!fixed && (
                  <View style={{ gap: 6, paddingTop: 10, borderTopWidth: 1, borderTopColor: C.line }}>
                    <Row between>
                      <T v="small" style={{ fontWeight: '700' }}>{t('ck.score')}</T>
                      <Pressable onPress={() => setGuide(g => !g)} hitSlop={8} accessibilityRole="button">
                        <T v="xs" style={{ color: C.primary, fontWeight: '600' }}>ⓘ {t('ck.scoreHelp')}</T>
                      </Pressable>
                    </Row>
                    {guide && <View style={{ backgroundColor: C.bg, borderRadius: 8, padding: 10 }}><T v="xs" style={{ color: C.fg, lineHeight: 18 }}>{t('ck.scoreGuide')}</T></View>}
                    <ScorePicker value={d.scores[id]} onChange={n => up(x => ({ ...x, scores: { ...x.scores, [id]: n } }))} />
                  </View>
                )}
                <Row between style={{ flexWrap: 'wrap' }}>
                  {prev ? <Button small kind="ghost" label={`‹ ${t('ck.prev')}`} onPress={() => go(prev)} /> : <View />}
                  {next && <Button small label={`${t('ck.next', { room: sectionLabel(next, t) })} ›`} onPress={() => go(next)} />}
                </Row>
                {!fixed && (
                  <Pressable onPress={() => removeRoom(id)} accessibilityRole="button" style={{ alignSelf: 'flex-start' }}>
                    <T v="xs" style={{ color: C.red }}>{t('form.removeRoom', { room: sectionLabel(id, t) })}</T>
                  </Pressable>
                )}
              </View>
            )}
          </View>
        );
      })}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {ADDABLE.filter(k => NUMBERED.includes(k) || !d.rooms.includes(k)).map(k => (
          <Button key={k} small kind="ghost" label={t('form.addRoom', { room: t(`room.${k}` as Key) })} onPress={() => addRoom(k)} />
        ))}
      </View>

      <View style={{ gap: 6 }}>
        <T v="small" style={{ fontWeight: '700', color: photoShort ? C.amber : C.fg }}>{t('ck.photos', { n: photoCount, min: MIN_PHOTOS })}</T>
        {photoCount < MIN_PHOTOS && (
          <>
            <T v="xs">{t('ck.photoReason', { min: MIN_PHOTOS })}</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {PHOTO_REASONS.map(r => <Chip key={r} small tone="muted" label={t(`why.${r}` as Key)} on={d.photoReason === r} onPress={() => up(x => ({ ...x, photoReason: x.photoReason === r ? undefined : r }))} />)}
            </View>
          </>
        )}
      </View>

      {needVideo && (
        <View style={{ gap: 8, borderWidth: 1, borderColor: d.video ? C.line : C.primary, borderRadius: 12, padding: 12 }}>
          <T v="title">{t('video.title')}</T>
          <T v="xs">{t('video.formHint', { tier: t(`tier.${tier}` as Key), max: fmtLen(VIDEO.MAX_SEC), mb: String(VIDEO.MAX_MB) })}</T>
          {d.video ? (
            <>
              <VideoBox video={d.video} />
              <Row between>
                <T v="small" style={{ fontWeight: '600' }}>{t('video.ready', { len: fmtLen(d.video.seconds) })}</T>
                {!busy && <Button small kind="ghost" label={t('video.remove')} onPress={() => up(x => ({ ...x, video: undefined }))} />}
              </Row>
            </>
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {Platform.OS !== 'web' && <Button small label={t('video.record')} onPress={() => pickVideo(true)} />}
              <Button small kind="ghost" label={t('video.pick')} onPress={() => pickVideo(false)} />
              {!live && <Button small kind="ghost" label={t('video.demoAdd')} onPress={() => up(x => ({ ...x, video: { seconds: 95 } }))} />}
            </View>
          )}
        </View>
      )}
      {/* 신청 링크: 보통 중개인이 의뢰인에게 직접 보내요 (2026-12-23 YC). 'DIRECT'로 저장 */}
      <View style={{ gap: 6 }}>
        <T v="small" style={{ fontWeight: '600' }}>{t('form.linkHow')}</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Chip small label={t('form.linkDirect')} on={d.appLink === APP_LINK_DIRECT} onPress={() => up(x => ({ ...x, appLink: APP_LINK_DIRECT }))} />
          <Chip small label={t('form.linkGot')} on={d.appLink !== APP_LINK_DIRECT} onPress={() => up(x => ({ ...x, appLink: x.appLink === APP_LINK_DIRECT ? '' : x.appLink }))} />
        </View>
        {d.appLink !== APP_LINK_DIRECT && (
          <Field label={t('form.link')} placeholder={t('form.linkPh')} value={d.appLink} onChangeText={v => up(x => ({ ...x, appLink: v }))} autoCapitalize="none" />
        )}
      </View>
      <Field label={t('ck.pros')} placeholder={t('ck.prosPh')} value={d.pros} onChangeText={v => up(x => ({ ...x, pros: v }))} />
      <Field label={t('form.summary')} placeholder={t('form.summaryPh')} value={d.summary} onChangeText={v => up(x => ({ ...x, summary: v }))} multiline />

      {missing.length > 0 && (
        <Callout tone="amber" icon={ICONS.info}>
          <T v="small" style={{ fontWeight: '700' }}>{t('ck.missingTitle')}</T>
          {missing.slice(0, 8).map(m => <T key={m} v="xs" style={{ color: C.fg }}>• {m}</T>)}
          {missing.length > 8 && <T v="xs">…</T>}
        </Callout>
      )}
      {progress !== null && (
        <View style={{ gap: 4 }}>
          <T v="small" style={{ fontWeight: '600' }}>{progress > 0 ? t('video.uploading', { pct: Math.round(progress * 100) }) : t('video.uploadingPhotos')}</T>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: C.tint, overflow: 'hidden' }}>
            <View style={{ width: `${Math.round(progress * 100)}%`, height: '100%', backgroundColor: C.primary }} />
          </View>
        </View>
      )}
      <Button label={busy ? t('loading') : missing.length ? t('ck.submitLeft', { n: missing.length }) : t('form.submit')}
        disabled={missing.length > 0 || busy} onPress={submit} />
    </Card>
  );
}

/** 항목 한 줄: 답 버튼 + (문제면) 중요도·사진·메모 + (미확인이면) 이유 */
function ItemRow({ room, def, x, star, optional, photos, onSet, onPhoto, onRemovePhoto }: {
  room: string; def: ItemDef; x?: Answer; star?: boolean; optional?: boolean; photos: Photo[];
  onSet: (x: Answer | null) => void; onPhoto: () => void; onRemovePhoto: (p: Photo) => void;
}) {
  const { t } = useStore();
  const bad = isBad(def, x?.a);
  // 도보 시간은 역 이름 메모를 남겨 둠 (다른 답으로 바꿔도)
  const keepNote = def.id === 'transport' && x?.note ? { note: x.note } : {};
  const pick = (a: string) => onSet(x?.a === a ? null : { a, ...keepNote });
  const label = (a: string) => (def.type === 'level' ? t(`scale.${def.scale}.${a}` as Key) : def.type === 'choice' ? t(`opt.${a}` as Key) : t(`ans.${a}` as Key));
  return (
    <View style={{ gap: 6, paddingTop: 8, borderTopWidth: 1, borderTopColor: C.line }}>
      <Row between>
        <T v="small" style={{ fontWeight: '600', flex: 1 }}>{star ? '★ ' : ''}{itemLabel(def, t)}</T>
      </Row>
      {def.type === 'date' ? (
        <View style={{ gap: 6 }}>
          <DateField value={x?.a === 'TEXT' && isIsoDate(x.v) ? x.v : undefined} onChange={v => onSet({ a: 'TEXT', v })} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {def.id === 'available' && <Chip small label={t('ck.dateNow')} on={x?.a === 'TEXT' && x.v === 'NOW'} onPress={() => onSet(x?.v === 'NOW' ? null : { a: 'TEXT', v: 'NOW' })} />}
            <Chip small tone="muted" label={t('ans.NOT_CHECKED')} on={x?.a === NOT_CHECKED} onPress={() => pick(NOT_CHECKED)} />
          </View>
        </View>
      ) : def.type === 'text' ? (
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
          <Field placeholder={t('ck.textPh')} value={x?.a === 'TEXT' ? x.v ?? '' : ''} onChangeText={v => onSet(v ? { a: 'TEXT', v } : null)} style={{ paddingVertical: 8 }} />
          <Chip small tone="muted" label={t('ans.NOT_CHECKED')} on={x?.a === NOT_CHECKED} onPress={() => pick(NOT_CHECKED)} />
        </View>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {optionsOf(def).map(a => <Chip key={a} label={label(a)} on={x?.a === a} tone={isBad(def, a) ? 'red' : 'primary'} onPress={() => pick(a)} />)}
          <Chip tone="muted" label={t('ans.NOT_CHECKED')} on={x?.a === NOT_CHECKED} onPress={() => pick(NOT_CHECKED)} />
          {def.na && <Chip tone="muted" label={t('ans.NA')} on={x?.a === NA} onPress={() => pick(NA)} />}
        </View>
      )}
      {def.id === 'transport' && x && x.a !== NOT_CHECKED && x.a !== 'TEXT' && (
        <Field placeholder={t('ck.transportNotePh')} value={x.note ?? ''} onChangeText={v => onSet({ ...x, note: v || undefined })} style={{ paddingVertical: 8 }} />
      )}
      {bad && x && (
        <View style={{ gap: 6, backgroundColor: C.redTint, borderRadius: 10, padding: 10 }}>
          <T v="xs" style={{ color: C.fg, fontWeight: '600' }}>{t('ck.issueSev')}</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {SEVS.map(s => <Chip key={s} small tone={s === 'check' ? 'red' : 'primary'} label={t(`sev.${s}` as Key)} on={x.sev === s} onPress={() => onSet({ ...x, sev: x.sev === s ? undefined : s })} />)}
          </View>
          {needsPhoto(def) && (
            <>
              {photos.length > 0 && <PhotoGrid photos={photos} onRemove={j => onRemovePhoto(photos[j])} />}
              <Button small kind="ghost" label={t('ck.issuePhoto')} onPress={onPhoto} />
            </>
          )}
          <Field placeholder={t('ck.issueNotePh')} value={x.note ?? ''} onChangeText={v => onSet({ ...x, note: v })} style={{ paddingVertical: 8, backgroundColor: C.surface }} />
        </View>
      )}
      {x?.a === NOT_CHECKED && (
        <View style={{ gap: 4 }}>
          <T v="xs">{t('ck.whyTitle')}</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {WHY.map(w => <Chip key={w} small tone="muted" label={t(`why.${w}` as Key)} on={x.why === w} onPress={() => onSet({ ...x, why: x.why === w ? undefined : w })} />)}
          </View>
        </View>
      )}
    </View>
  );
}

/**
 * 영상 길이(초). 휴대폰은 ImagePicker가 밀리초로 주고, 웹은 초로 줍니다(가끔 비어 있음).
 * 웹은 <video> 메타데이터로 직접 다시 읽고, 끝내 모르면 0을 돌려줘서 길이 검사를 건너뜁니다.
 */
async function videoSeconds(uri: string, duration?: number | null) {
  const ok = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0;
  if (Platform.OS !== 'web') return ok(duration) ? duration / 1000 : 0;
  const read = await new Promise<number>(resolve => {
    try {
      const v = document.createElement('video');
      const done = (n: number) => { clearTimeout(timer); v.onloadedmetadata = v.onerror = null; v.removeAttribute('src'); resolve(n); };
      const timer = setTimeout(() => done(0), 5000);
      v.preload = 'metadata';
      v.muted = true;
      v.onloadedmetadata = () => done(ok(v.duration) ? v.duration : 0);
      v.onerror = () => done(0);
      v.src = uri;
    } catch { resolve(0); }
  });
  return read || (ok(duration) ? duration : 0);
}
