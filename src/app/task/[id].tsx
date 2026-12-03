// Mate용 일감 상세: 지원, GPS 체크인, 리포트 작성·제출
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Field, ScorePicker } from '@/components/form';
import { Screen } from '@/components/screen';
import { Button, Callout, Card, ICONS, KV, Pill, PhotoGrid, ReportView, Row, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { CHECK_ITEMS, money, payout, tierOf, type Job, type Photo } from '@/lib/domain';
import type { Key } from '@/lib/i18n';
import { useJob, useStore } from '@/lib/store';

export default function MateTask() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const job = useJob(id);
  const { live, meId, isMate, apply, checkIn: doCheckIn, showToast, t, fmtDate } = useStore();

  if (!job) return <Screen back={t('back.list')}><T v="muted">{t('task.notFound')}</T></Screen>;
  const applied = job.applicants.includes(meId);
  const mine = job.mateId === meId;
  const tier = tierOf(job.tier);

  async function checkIn() {
    // TODO: expo-location으로 현재 위치를 받아 매물 좌표와 100m 이내인지 서버에서 검증
    if (await doCheckIn(job!.id, t('task.checkinSim'))) showToast(t('task.checkedIn'));
  }

  return (
    <Screen back={t('back.list')}>
      <Pill status={job.status} />
      <T v="h2">{job.address}, {job.suburb}</T>
      <Card>
        <Row between><T v="muted">{t('task.payout')}</T><T v="title">{money(payout(job))}</T></Row>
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

      {mine && job.status === 'assigned' && (
        <>
          <Callout icon={ICONS.pin}>{t('task.checkinNote')}</Callout>
          <Button label={t('task.checkin')} onPress={checkIn} />
        </>
      )}
      {mine && job.status === 'checked_in' && job.checkIn && (
        <>
          <Callout tone="green" icon={ICONS.pin}>{t('task.checkedInAt', { time: job.checkIn.time, note: job.checkIn.note })}</Callout>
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
  const [scores, setScores] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [summary, setSummary] = useState('');
  const [appLink, setAppLink] = useState('');
  const done = CHECK_ITEMS.every(id => scores[id]);

  async function pick() {
    // TODO: 업로드는 Supabase Storage, 촬영 시각(EXIF) 검증
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, quality: 0.6, selectionLimit: 12 });
    if (res.canceled) return;
    setPhotos(p => [...p, ...res.assets.map((a, i) => ({ uri: a.uri, label: a.fileName?.replace(/\.[^.]+$/, '').slice(0, 12) || t('form.photo', { n: p.length + i + 1 }) }))]);
  }

  async function submit() {
    setBusy(true);
    const ok = await submitReport(job.id, {
      scores, notes, photos: photos.length ? photos : [{ label: t('form.noPhotos') }], summary: summary || t('form.defaultSummary'), appLink,
    });
    setBusy(false);
    if (ok) showToast(t('form.submitted'));
  }

  return (
    <Card>
      <T v="sec">{t('form.title')}</T>
      {CHECK_ITEMS.map(id => (
        <View key={id} style={{ gap: 6 }}>
          <T v="small" style={{ fontWeight: '600' }}>{t(`check.${id}` as Key)}</T>
          <ScorePicker value={scores[id]} onChange={n => setScores(s => ({ ...s, [id]: n }))} />
          <Field placeholder={t('form.notePh')} value={notes[id] ?? ''} onChangeText={v => setNotes(s => ({ ...s, [id]: v }))} style={{ paddingVertical: 8 }} />
        </View>
      ))}
      <T v="small" style={{ fontWeight: '600' }}>{t('form.photos')}</T>
      {photos.length > 0 && <PhotoGrid photos={photos} onRemove={i => setPhotos(p => p.filter((_, k) => k !== i))} />}
      <Pressable onPress={pick} style={{ borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.line, borderRadius: 12, padding: 14, alignItems: 'center' }}>
        <T v="muted">{t('form.addPhotos')}</T>
      </Pressable>
      {!live && (
        <Pressable onPress={() => setPhotos(p => [...p, ...[0, 1, 2, 3, 4, 5].map(n => ({ label: t(`form.sample.${n}` as Key) }))])}>
          <T v="small" style={{ color: C.primary, fontWeight: '600' }}>{t('form.samplePhotos')}</T>
        </Pressable>
      )}
      <Field label={t('form.link')} placeholder={t('form.linkPh')} value={appLink} onChangeText={setAppLink} autoCapitalize="none" />
      <Field label={t('form.summary')} placeholder={t('form.summaryPh')} value={summary} onChangeText={setSummary} multiline />
      <Button label={busy ? t('loading') : done ? t('form.submit') : t('form.incomplete')} disabled={!done || busy} onPress={submit} />
    </Card>
  );
}
