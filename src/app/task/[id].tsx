// Mate용 일감 상세: 지원, GPS 체크인, 리포트 작성·제출
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Field, ScorePicker } from '@/components/form';
import { Screen } from '@/components/screen';
import { Button, Callout, Card, ICONS, KV, Pill, PhotoGrid, ReportView, Row, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { CHECK_ITEMS, ME_MATE, fmtDate, money, nowTime, payout, tierOf, type Job, type Photo } from '@/lib/domain';
import { useJob, useStore } from '@/lib/store';

export default function MateTask() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const job = useJob(id);
  const { update, showToast } = useStore();

  if (!job) return <Screen back="목록"><T v="muted">일감을 찾을 수 없어요.</T></Screen>;
  const applied = job.applicants.includes(ME_MATE);
  const mine = job.mateId === ME_MATE;
  const tier = tierOf(job.tier);

  function checkIn() {
    // TODO: expo-location으로 현재 위치를 받아 매물 좌표와 100m 이내인지 서버에서 검증
    update(job!.id, { status: 'checked_in', checkIn: { time: nowTime(), note: '매물 반경 40m 이내 확인 (시뮬레이션)' } });
    showToast('체크인했어요. 의뢰인에게 알렸어요.');
  }

  return (
    <Screen back="목록">
      <Pill status={job.status} />
      <T v="h2">{job.address}, {job.suburb}</T>
      <Card>
        <Row between><T v="muted">예상 수익</T><T v="title">{money(payout(job))}</T></Row>
        <KV rows={[
          ['일시', `${fmtDate(job.date)} ${job.time}`],
          ['거리', `${job.km}km`],
          ['서비스', `${tier.name} · ${tier.desc}`],
          ['중개인', job.agent],
          ['의뢰인', job.requester],
          ...(job.notes ? [['요청', job.notes] as [string, string]] : []),
        ]} />
      </Card>

      {job.status === 'open' && (applied
        ? <Callout tone="green">{`지원했어요. 의뢰인이 선택하면 알림을 보내드려요.${job.mine ? ' (데모: 의뢰인 모드로 바꿔 직접 선택해보세요)' : ''}`}</Callout>
        : <Button label="이 인스펙션 지원하기" onPress={() => { update(job.id, { applicants: [...job.applicants, ME_MATE] }); showToast('지원했어요'); }} />)}

      {mine && job.status === 'assigned' && (
        <>
          <Callout icon={ICONS.pin}>현장에 도착하면 체크인하세요. 매물 반경 100m 안에서만 체크인돼요.</Callout>
          <Button label="현장 도착 · GPS 체크인" onPress={checkIn} />
        </>
      )}
      {mine && job.status === 'checked_in' && job.checkIn && (
        <>
          <Callout tone="green" icon={ICONS.pin}>{`${job.checkIn.time} 체크인 완료 · ${job.checkIn.note}`}</Callout>
          <ReportForm job={job} />
        </>
      )}
      {mine && job.report && <ReportView job={job} />}
      {mine && job.status === 'reported' && <Callout icon={ICONS.lock}>{`의뢰인이 확인하면 ${money(payout(job))}이 정산돼요.`}</Callout>}
    </Screen>
  );
}

function ReportForm({ job }: { job: Job }) {
  const { update, showToast } = useStore();
  const [scores, setScores] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [summary, setSummary] = useState('');
  const [appLink, setAppLink] = useState('');
  const done = CHECK_ITEMS.every(it => scores[it.id]);

  async function pick() {
    // TODO: 업로드는 Supabase Storage, 촬영 시각(EXIF) 검증
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, quality: 0.6, selectionLimit: 12 });
    if (res.canceled) return;
    setPhotos(p => [...p, ...res.assets.map((a, i) => ({ uri: a.uri, label: a.fileName?.replace(/\.[^.]+$/, '').slice(0, 12) || `사진 ${p.length + i + 1}` }))]);
  }

  function submit() {
    update(job.id, {
      status: 'reported',
      report: { scores, notes, photos: photos.length ? photos : [{ label: '사진 없음' }], summary: summary || '체크리스트 항목별 메모를 확인해주세요.', appLink, submittedAt: nowTime() },
    });
    showToast('리포트를 제출했어요. 의뢰인 확인 후 정산됩니다.');
  }

  return (
    <Card>
      <T v="sec">리포트 작성</T>
      {CHECK_ITEMS.map(it => (
        <View key={it.id} style={{ gap: 6 }}>
          <T v="small" style={{ fontWeight: '600' }}>{it.label}</T>
          <ScorePicker value={scores[it.id]} onChange={n => setScores(s => ({ ...s, [it.id]: n }))} />
          <Field placeholder="메모 (선택)" value={notes[it.id] ?? ''} onChangeText={v => setNotes(s => ({ ...s, [it.id]: v }))} style={{ paddingVertical: 8 }} />
        </View>
      ))}
      <T v="small" style={{ fontWeight: '600' }}>사진</T>
      {photos.length > 0 && <PhotoGrid photos={photos} onRemove={i => setPhotos(p => p.filter((_, k) => k !== i))} />}
      <Pressable onPress={pick} style={{ borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.line, borderRadius: 12, padding: 14, alignItems: 'center' }}>
        <T v="muted">사진 추가 (여러 장 선택 가능)</T>
      </Pressable>
      <Pressable onPress={() => setPhotos(p => [...p, ...['거실', '주방', '욕실', '침실', '마당 펜스', '세탁실'].map(label => ({ label }))])}>
        <T v="small" style={{ color: C.primary, fontWeight: '600' }}>예시 사진 자리 채우기</T>
      </Pressable>
      <Field label="중개인에게 받은 신청 링크" placeholder="예: apply.example.com/..." value={appLink} onChangeText={setAppLink} autoCapitalize="none" />
      <Field label="총평" placeholder="의뢰인이 가장 먼저 알아야 할 점" value={summary} onChangeText={setSummary} multiline />
      <Button label={done ? '리포트 제출' : '8개 항목 점수를 모두 선택하세요'} disabled={!done} onPress={submit} />
    </Card>
  );
}
