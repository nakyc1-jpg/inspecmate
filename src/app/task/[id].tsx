// Mate용 일감 상세: 지원, GPS 체크인, 리포트 작성·제출
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Platform, Pressable, View } from 'react-native';

import { MateAuthority } from '@/components/authority';
import { MateRefusal } from '@/components/refusal';
import { MateReconfirm, MateReschedule } from '@/components/reconfirm';
import { Field, ScorePicker } from '@/components/form';
import { CancelledNote, MateCancel } from '@/components/cancel-booking';
import { ReportForm } from '@/components/report-form';
import { Screen } from '@/components/screen';
import { DisputeInfo } from '@/components/dispute';
import { ReportView, factsLine, occupantsLine, prioLine } from '@/components/report-view';
import { VideoBox, fmtLen } from '@/components/video';
import { Button, Callout, Card, ICONS, KV, Pill, PhotoGrid, Row, T, areaLabel, checkinText, HouseBanner } from '@/components/ui';
import { C } from '@/constants/theme';
import { canChat } from '@/lib/chat';
import { DEFAULT_ROOMS, MULTI_ROOMS, afterFee, PROPERTY_CHECKS, ROOM_KINDS, VIDEO, extrasOf, hasCall, hasVideo, money, nextRoomId, roomKind, sortRooms, tierOf, type CallContact, type Job, type Photo, type ReportVideo, type RoomKind } from '@/lib/domain';
import type { Key } from '@/lib/i18n';
import { prefList, useSpokenT } from '@/lib/spoken';
import { canCheckInToday, entryRefused, localDay } from '@/lib/domain';
import { useJob, useStore } from '@/lib/store';

export default function MateTask() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const job = useJob(id);
  const { live, meId, isMate, apply, checkIn: doCheckIn, showToast, t, fmtDate, hasUnread, feeInfo, payoutOf } = useStore();
  const st = useSpokenT();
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
      <MateReconfirm job={job} />
      <MateReschedule job={job} />
      <Card>
        <Row between>
          <T v="muted">{t('task.payout')}</T>
          <T v="title">{money(payoutOf(job))}</T>
        </Row>
        {extrasOf(job) > 0 && (
          <T v="xs" style={{ textAlign: 'right' }}>{t('task.includes', { items: [
            job.surcharge ? t('task.extraLarge', { amount: money(afterFee(job.surcharge, job.feeRate ?? feeInfo.rate)) }) : '',
            job.boost ? t('task.extraBoost', { amount: money(job.boost) }) : '',
          ].filter(Boolean).join(' · ') })}</T>
        )}
        <KV rows={[
          [t('job.when'), `${fmtDate(job.date)} ${job.time}`],
          ...(job.km != null ? [[t('task.distance'), `${job.km} km`] as [string, string]] : []),
          [t('job.service'), `${t(`tier.${tier.id}` as Key)} · ${t(`tier.${tier.id}.desc` as Key)}`],
          [t('job.agent'), job.agent.replace(/[·\s]/g, '') ? job.agent : t('job.agentNoneMate')],
          [t('task.client'), job.requester],
          ...(factsLine(job, t) ? [[t('job.property'), factsLine(job, t)!] as [string, string]] : []),
          ...(job.notes ? [[t('job.notes'), job.notes] as [string, string]] : []),
          ...(prioLine(job, t) ? [[t('job.priorities'), prioLine(job, t)] as [string, string]] : []),
          ...(occupantsLine(job, t) ? [[t('job.occupants'), occupantsLine(job, t)!] as [string, string]] : []),
        ]} />
        {!!job.editedAt && <T v="xs">✎ {t('edit.edited')} · {fmtDate(localDay(job.editedAt))}</T>}
      </Card>

      {job.status === 'open' && !!job.prefLangs?.length && <Callout icon={ICONS.people}>{st('mateSees', { lang: prefList(job.prefLangs) })}</Callout>}
      {job.status === 'open' && (applied
        ? <Callout tone="green">{t('task.applied') + (job.mine ? t('task.appliedDemo') : '')}</Callout>
        : (!live || !job.mine) && isMate && <Button label={t('task.apply')} onPress={async () => { if (await apply(job.id)) showToast(t('task.appliedToast')); }} />)}

      {mine && canChat(job) && <Button kind="ghost" label={t('chat.open', { name: job.requester || t('task.client') }) + (hasUnread(job) ? ` · ${t('chat.new')}` : '')} onPress={() => router.push(`/chat/${job.id}`)} />}
      {mine && <MateAuthority job={job} />}
      {mine && hasCall(job.tier) && (job.status === 'assigned' || job.status === 'checked_in') && <MateCall job={job} />}
      {mine && job.status === 'assigned' && (
        <>
          {canCheckInToday(job) ? (
            <>
              <Callout icon={ICONS.pin}>{t('task.checkinNote')}</Callout>
              <Button label={locating ? t('checkin.locating') : t('task.checkin')} onPress={checkIn} disabled={locating} />
            </>
          ) : (
            // 체크인은 인스펙션 당일부터 (2026-12-28 YC)
            <Callout icon={ICONS.clock}>{t('checkin.fromDay', { date: fmtDate(job.date) })}</Callout>
          )}
          <MateCancel job={job} />
        </>
      )}
      {mine && <CancelledNote job={job} />}
      {mine && job.status !== 'checked_in' && job.refusal && <MateRefusal job={job} />}
      {mine && job.status === 'checked_in' && job.checkIn && (
        <>
          <Callout tone="green" icon={ICONS.pin}>{t('task.checkedInAt', { time: job.checkIn.time, note: checkinText(job.checkIn, t) })}</Callout>
          <MateRefusal job={job} />
          {!entryRefused(job) && <ReportForm job={job} />}
        </>
      )}
      {mine && job.report && <ReportView job={job} />}
      {mine && job.status === 'reported' && <Callout icon={ICONS.lock}>{t('task.pendingPay', { amount: money(payoutOf(job)) })}</Callout>}
      {mine && <DisputeInfo job={job} who="mate" />}
    </Screen>
  );
}

/** Premium: 의뢰인이 알려준 앱으로 영상통화. 연락처는 점검 전·중에만 Mate에게 보입니다. */
function MateCall({ job }: { job: Job }) {
  const { t, fmtDate, showToast } = useStore();
  const c = job.callContact;
  const when = `${fmtDate(job.date)} ${job.time}`;
  if (!c) return <Callout tone="amber" icon={ICONS.info}>{t('call.mateWaiting')}</Callout>;
  const app = t(c.app === 'whatsapp' ? 'call.whatsapp' : 'call.facetime');
  async function open() {
    const url = callUrl(c!);
    try { await Linking.openURL(url); } catch { showToast(t('call.openFailed', { app, handle: c!.handle })); }
  }
  return (
    <Callout tone="green" icon={ICONS.info}>
      <T v="small" style={{ fontWeight: '700' }}>{t('call.mateNote', { when, app })}</T>
      <T v="body" style={{ fontWeight: '600' }} >{c.handle}</T>
      <View style={{ marginTop: 6 }}>
        <Button small label={c.app === 'facetime' ? t('call.facetimeStart') : t('call.mateOpen', { app })} onPress={open} />
      </View>
      <T v="xs">{c.app === 'facetime' ? t('call.facetimeHint', { handle: c.handle }) : t('call.whatsappHint')}</T>
    </Callout>
  );
}

/** WhatsApp은 wa.me/<국가번호포함 숫자> (호주 04… → 614…, 대화창까지만 열림). FaceTime은 facetime:// 로 바로 영상통화 시작 */
function callUrl(c: CallContact) {
  if (c.app === 'facetime') return `facetime://${c.handle.replace(/\s+/g, '')}`;
  let d = c.handle.replace(/\D/g, '');
  if (d.startsWith('0') && d.length === 10) d = '61' + d.slice(1);
  return `https://wa.me/${d}`;
}
