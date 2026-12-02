// 의뢰인용 의뢰 상세: 지원자 선택, 진행 상태, 리포트 확인·결제 확정, 리뷰
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Field, StarPicker } from '@/components/form';
import { Screen } from '@/components/screen';
import { Button, Callout, Card, ICONS, KV, MateCard, Pill, Progress, ReportView, Stars, T } from '@/components/ui';
import { MATES, fmtDate, money, tierOf } from '@/lib/domain';
import { useJob, useStore } from '@/lib/store';

export default function RequesterJob() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const job = useJob(id);
  const { update, showToast } = useStore();
  const [stars, setStars] = useState(5);
  const [text, setText] = useState('');

  if (!job) return <Screen back="내 의뢰"><T v="muted">의뢰를 찾을 수 없어요.</T></Screen>;
  const mate = job.mateId ? MATES[job.mateId] : undefined;
  const tier = tierOf(job.tier);

  return (
    <Screen back="내 의뢰">
      <Pill status={job.status} />
      <T v="h2">{job.address}, {job.suburb}</T>
      <Progress status={job.status} />
      <Card>
        <KV rows={[
          ['일시', `${fmtDate(job.date)} ${job.time}`],
          ['중개인', job.agent],
          ['임대료', `주 ${money(job.rent)}`],
          ['서비스', `${tier.name} · ${money(tier.price)} (보관 중)`],
          ...(job.notes ? [['요청', job.notes] as [string, string]] : []),
        ]} />
      </Card>

      {job.status === 'open' && (
        <>
          <T v="sec">지원한 Mate {job.applicants.length}</T>
          {job.applicants.length === 0 && <Callout>근처 Mate들에게 알림을 보냈어요. 지원이 들어오면 여기에 표시됩니다.</Callout>}
          {job.applicants.map(mid => (
            <MateCard key={mid} m={MATES[mid]} action={
              <Button label="이 Mate로 배정하기" onPress={() => { update(job.id, { status: 'assigned', mateId: mid }); showToast(`${MATES[mid].name} 님으로 배정했어요`); }} />
            } />
          ))}
          <Button kind="danger" label="의뢰 취소 (전액 환불)" onPress={() => { update(job.id, { status: 'cancelled' }); showToast('의뢰를 취소했어요. 전액 환불됩니다.'); }} />
        </>
      )}

      {mate && job.status !== 'open' && (<><T v="sec">담당 Mate</T><MateCard m={mate} /></>)}
      {job.status === 'assigned' && <Callout icon={ICONS.pin}>인스펙션 당일 Mate가 현장에서 GPS 체크인하면 바로 알려드릴게요.</Callout>}
      {job.status === 'checked_in' && job.checkIn && (
        <Callout tone="green" icon={ICONS.pin}>{`${job.checkIn.time} 현장 도착 · ${job.checkIn.note}. 리포트를 작성하고 있어요.`}</Callout>
      )}
      {job.report && <ReportView job={job} />}

      {job.status === 'reported' && (
        <>
          <Callout icon={ICONS.lock}>리포트를 확인하면 보관 중인 금액이 Mate에게 지급돼요. 48시간 동안 확인하지 않으면 자동으로 확정됩니다.</Callout>
          <Button label="리포트 확인 · 결제 확정" onPress={() => { update(job.id, { status: 'completed' }); showToast('결제를 확정했어요. 리뷰를 남겨주세요.'); }} />
          <Button kind="danger" label="문제 신고" onPress={() => { update(job.id, { status: 'disputed' }); showToast('문제 신고를 접수했어요.'); }} />
        </>
      )}
      {job.status === 'disputed' && (
        <Callout tone="amber">신고를 접수했어요. 운영팀이 GPS 기록, 사진, 채팅을 확인해 48시간 안에 연락드립니다. 그동안 결제는 보류돼요.</Callout>
      )}

      {job.status === 'completed' && !job.review && mate && (
        <Card>
          <T v="title">{mate.name} 님은 어땠나요?</T>
          <StarPicker value={stars} onChange={setStars} />
          <Field label="리뷰" placeholder="다른 의뢰인에게 도움이 될 한마디" value={text} onChangeText={setText} multiline />
          <Button label="리뷰 남기기" onPress={() => { update(job.id, { review: { stars, text } }); showToast('리뷰를 남겼어요.'); }} />
        </Card>
      )}
      {job.review && (
        <Card>
          <T v="sec">내 리뷰</T>
          <Stars n={job.review.stars} size={18} />
          {!!job.review.text && <T v="small">{job.review.text}</T>}
        </Card>
      )}
    </Screen>
  );
}
