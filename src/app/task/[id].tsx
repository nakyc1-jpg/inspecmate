// Mate용 일감 상세: 지원, GPS 체크인, 리포트 작성·제출
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Field, ScorePicker } from '@/components/form';
import { Screen } from '@/components/screen';
import { Button, Callout, Card, ICONS, KV, Pill, PhotoGrid, ReportView, Row, T, areaLabel, checkinText, FeeLine, HouseBanner } from '@/components/ui';
import { C } from '@/constants/theme';
import { canChat } from '@/lib/chat';
import { DEFAULT_ROOMS, MULTI_ROOMS, PROPERTY_CHECKS, ROOM_KINDS, money, nextRoomId, payout, roomKind, sortRooms, tierOf, type Job, type Photo, type RoomKind } from '@/lib/domain';
import type { Key } from '@/lib/i18n';
import { useJob, useStore } from '@/lib/store';

export default function MateTask() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const job = useJob(id);
  const { live, meId, isMate, apply, checkIn: doCheckIn, showToast, t, fmtDate, hasUnread } = useStore();
  const [locating, setLocating] = useState(false);

  if (!job) return <Screen back={t('back.list')}><T v="muted">{t('task.notFound')}</T></Screen>;
  const applied = job.applicants.includes(meId);
  const mine = job.mateId === meId;
  const tier = tierOf(job.tier);

  async function checkIn() {
    // 기기 GPS 위치를 받아 서버(check-in 함수)가 매물과 100m 이내인지 확인합니다.
    setLocating(true);
    try {
      if (await doCheckIn(job!.id, t('task.checkinSim'))) showToast(t('task.checkedIn'));
    } finally {
      setLocating(false);
    }
  }

  return (
    <Screen back={t('back.list')}>
      <HouseBanner uri={job.photo} />
      <Pill status={job.status} />
      <T v="h2">{job.address}, {job.suburb}</T>
      <Card>
        <Row between>
          <T v="muted">{t('task.payout')}</T>
          <View style={{ alignItems: 'flex-end' }}><T v="title">{money(payout(job))}</T><FeeLine job={job} /></View>
        </Row>
        <KV rows={[
          [t('job.when'), `${fmtDate(job.date)} ${job.time}`],
          [t('task.distance'), `${job.km} km`],
          [t('job.service'), `${t(`tier.${tier.id}` as Key)} · ${t(`tier.${tier.id}.desc` as Key)}`],
          [t('job.agent'), job.agent],
          [t('task.client'), job.requester],
          ...(job.notes ? [[t('job.notes'), job.notes] as [string, string]] : []),
        ]} />
      </Card>

      {job.status === 'open' && (applied
        ? <Callout tone="green">{t('task.applied') + (job.mine ? t('task.appliedDemo') : '')}</Callout>
        : (!live || !job.mine) && isMate && <Button label={t('task.apply')} onPress={async () => { if (await apply(job.id)) showToast(t('task.appliedToast')); }} />)}

      {mine && canChat(job) && <Button kind="ghost" label={t('chat.open', { name: job.requester || t('task.client') }) + (hasUnread(job) ? ` · ${t('chat.new')}` : '')} onPress={() => router.push(`/chat/${job.id}`)} />}
      {mine && job.status === 'assigned' && (
        <>
          <Callout icon={ICONS.pin}>{t('task.checkinNote')}</Callout>
          <Button label={locating ? t('checkin.locating') : t('task.checkin')} onPress={checkIn} disabled={locating} />
        </>
      )}
      {mine && job.status === 'checked_in' && job.checkIn && (
        <>
          <Callout tone="green" icon={ICONS.pin}>{t('task.checkedInAt', { time: job.checkIn.time, note: checkinText(job.checkIn, t) })}</Callout>
          <ReportForm job={job} />
        </>
      )}
      {mine && job.report && <ReportView job={job} />}
      {mine && job.status === 'reported' && <Callout icon={ICONS.lock}>{t('task.pendingPay', { amount: money(payout(job)) })}</Callout>}
    </Screen>
  );
}

function ReportForm({ job }: { job: Job }) {
  const { live, submitReport, showToast, t } = useStore();
  const [busy, setBusy] = useState(false);
  const [rooms, setRooms] = useState<string[]>(DEFAULT_ROOMS);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [summary, setSummary] = useState('');
  const [appLink, setAppLink] = useState('');
  const items = [...rooms, ...PROPERTY_CHECKS];
  const left = items.filter(id => !scores[id]).length;

  const setScore = (id: string) => (n: number) => setScores(s => ({ ...s, [id]: n }));
  const setNote = (id: string) => (v: string) => setNotes(s => ({ ...s, [id]: v }));

  function addRoom(kind: RoomKind) {
    setRooms(r => sortRooms([...r, nextRoomId(r, kind)]));
  }
  function removeRoom(id: string) {
    setRooms(r => r.filter(x => x !== id));
    setPhotos(p => p.filter(x => x.area !== id));
  }

  /** area가 없으면 '기타 사진' */
  async function pick(area?: string) {
    // TODO: 촬영 시각(EXIF) 검증
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, quality: 0.6, selectionLimit: 12 });
    if (res.canceled) return;
    setPhotos(p => {
      const count = p.filter(x => x.area === area).length;
      const label = (n: number) => (area ? `${areaLabel(area, t)} · ${n}` : t('form.photo', { n }));
      return [...p, ...res.assets.map((a, i) => ({ uri: a.uri, area, label: label(count + i + 1) }))];
    });
  }

  async function submit() {
    setBusy(true);
    // 삭제한 공간의 점수·메모는 빼고 보냅니다.
    const keep = <V,>(o: Record<string, V>) => Object.fromEntries(Object.entries(o).filter(([k, v]) => items.includes(k) && v !== ''));
    const ok = await submitReport(job.id, {
      scores: keep(scores), notes: keep(notes), photos: photos.length ? photos : [{ label: t('form.noPhotos') }],
      summary: summary || t('form.defaultSummary'), appLink,
    });
    setBusy(false);
    if (ok) showToast(t('form.submitted'));
  }

  const photoButton = (area?: string) => (
    <Pressable onPress={() => pick(area)} style={{ borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.line, borderRadius: 10, padding: 10, alignItems: 'center' }}>
      <T v="small" style={{ color: C.primary, fontWeight: '600' }}>{area ? t('form.roomPhotos') : t('form.addPhotos')}</T>
    </Pressable>
  );
  const removePhoto = (target: Photo) => setPhotos(p => p.filter(x => x !== target));

  return (
    <Card>
      <T v="sec">{t('form.title')}</T>
      <Callout icon={ICONS.info}>{t('form.scale')}</Callout>

      <T v="title">{t('form.rooms')}</T>
      <T v="muted">{t('form.roomsHint')}</T>
      {rooms.map(id => {
        const kind = roomKind(id)!;
        const mine = photos.filter(p => p.area === id);
        return (
          <View key={id} style={{ gap: 6, borderWidth: 1, borderColor: C.line, borderRadius: 12, padding: 12 }}>
            <Row between>
              <View style={{ flex: 1 }}>
                <T v="small" style={{ fontWeight: '700' }}>{areaLabel(id, t)}</T>
                <T v="xs">{t(`room.hint.${kind}` as Key)}</T>
              </View>
              {!DEFAULT_ROOMS.slice(0, 3).includes(id) && (
                <Pressable onPress={() => removeRoom(id)} accessibilityLabel={t('form.removeRoom', { room: areaLabel(id, t) })} hitSlop={8}>
                  <T v="small" style={{ color: C.muted }}>✕</T>
                </Pressable>
              )}
            </Row>
            <ScorePicker value={scores[id]} onChange={setScore(id)} />
            <Field placeholder={t('form.notePh')} value={notes[id] ?? ''} onChangeText={setNote(id)} style={{ paddingVertical: 8 }} />
            {mine.length > 0 && <PhotoGrid photos={mine} onRemove={i => removePhoto(mine[i])} />}
            {photoButton(id)}
          </View>
        );
      })}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {ROOM_KINDS.filter(k => MULTI_ROOMS.includes(k) || !rooms.includes(k)).map(k => (
          <Button key={k} small kind="ghost" label={t('form.addRoom', { room: t(`room.${k}` as Key) })} onPress={() => addRoom(k)} />
        ))}
      </View>

      <T v="title">{t('form.property')}</T>
      {PROPERTY_CHECKS.map(id => (
        <View key={id} style={{ gap: 6 }}>
          <View>
            <T v="small" style={{ fontWeight: '700' }}>{t(`check.${id}` as Key)}</T>
            <T v="xs">{t(`check.hint.${id}` as Key)}</T>
          </View>
          <ScorePicker value={scores[id]} onChange={setScore(id)} />
          <Field placeholder={t('form.notePh')} value={notes[id] ?? ''} onChangeText={setNote(id)} style={{ paddingVertical: 8 }} />
        </View>
      ))}

      <T v="small" style={{ fontWeight: '600' }}>{t('form.otherPhotos')}</T>
      {photos.some(p => !p.area) && <PhotoGrid photos={photos.filter(p => !p.area)} onRemove={i => removePhoto(photos.filter(p => !p.area)[i])} />}
      {photoButton()}
      {!live && (
        <Pressable onPress={() => setPhotos(p => [...p, ...rooms.map(area => ({ area, label: areaLabel(area, t) }))])}>
          <T v="small" style={{ color: C.primary, fontWeight: '600' }}>{t('form.samplePhotos')}</T>
        </Pressable>
      )}
      <Field label={t('form.link')} placeholder={t('form.linkPh')} value={appLink} onChangeText={setAppLink} autoCapitalize="none" />
      <Field label={t('form.summary')} placeholder={t('form.summaryPh')} value={summary} onChangeText={setSummary} multiline />
      <Button label={busy ? t('loading') : left === 0 ? t('form.submit') : t('form.incomplete', { n: left })} disabled={left > 0 || busy} onPress={submit} />
    </Card>
  );
}
