// 의뢰인용 의뢰 상세: Mate 선택과 결제, 진행 상태, 리포트 확인·결제 확정, 리뷰
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { ClientAuthority } from '@/components/authority';
import { ClientRefusal } from '@/components/refusal';
import { Field, StarPicker } from '@/components/form';
import { CancelledNote, ClientCancel, OpenCancel } from '@/components/cancel-booking';
import { MateReviews } from '@/components/mate-reviews';
import { ClientReschedule, WaitingConfirm } from '@/components/reconfirm';
import { Screen } from '@/components/screen';
import { DisputeForm, DisputeInfo } from '@/components/dispute';
import { ReportView, factsLine, occupantsLine, prioLine } from '@/components/report-view';
import { Button, Callout, Card, ICONS, KV, MateCard, Pill, Progress, Row, Stars, T, checkinText, HouseBanner } from '@/components/ui';
import { C } from '@/constants/theme';
import { canChat } from '@/lib/chat';
import { BOOSTS, boostReadyAt, speaksAny, extrasOf, hasCall, jobPrice, money, tierOf, welcomePrice, type CallApp, type Job } from '@/lib/domain';
import { formatFullDate, type Key } from '@/lib/i18n';
import { prefList, useSpokenT } from '@/lib/spoken';
import { useJob, useStore } from '@/lib/store';
import { canEdit, localDay } from '@/lib/domain';
import { Text } from '@/components/text';

export default function RequesterJob() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const job = useJob(id);
  const { live, mates, hasUnread, bookAndPay, bookWithCredit, promos, confirm, review, showToast, t, fmtDate, lang } = useStore();
  const st = useSpokenT();
  const [busy, setBusy] = useState(false);
  const [payFor, setPayFor] = useState<string | null>(null); // 결제 확인 중인 Mate
  const [payByCard, setPayByCard] = useState(false); // 묶음권 쿠폰이 있어도 카드로 결제
  const [stars, setStars] = useState(5);
  const [text, setText] = useState('');
  const [disputing, setDisputing] = useState(false); // 문제 제기 양식 열림

  if (!job) return <Screen back={t('back.myRequests')}><T v="muted">{t('job.notFound')}</T></Screen>;
  const mate = job.mateId ? mates[job.mateId] : undefined;
  const tier = tierOf(job.tier);
  // 지원자 순서: 원하는 언어를 하는 Mate 먼저 → 별점 높은 순 → 완료 건수 많은 순 → 지원한 순 (2026-12-23 YC)
  const pref = job.prefLangs ?? [];
  const applicants = job.applicants.filter(mid => mates[mid])
    .map((mid, i) => ({ mid, i, lang: speaksAny(mates[mid].langs, pref) ? 0 : 1, m: mates[mid] }))
    .sort((a, b) => a.lang - b.lang || b.m.rating - a.m.rating || b.m.done - a.m.done || a.i - b.i)
    .map(x => x.mid);
  const tierName = t(`tier.${tier.id}` as Key);
  const where = `${job.address}, ${job.suburb}`;

  // Mate를 고른 직후 결제 확인 화면
  if (job.status === 'open' && payFor) {
    const m = mates[payFor];
    if (!m) return null;
    // 같은 등급 묶음권 쿠폰이 있으면 기본으로 쿠폰 사용. 신규 쿠폰은 카드 결제에만 자동 적용.
    const credits = promos.credits.filter(c => c.tier === job.tier);
    // 다른 등급 쿠폰만 있으면 왜 못 쓰는지 알려 줘요 (쿠폰은 같은 등급 의뢰에만)
    const otherCredits = (['basic', 'standard', 'premium'] as const)
      .filter(id => id !== job.tier)
      .map(id => ({ id, n: promos.credits.filter(c => c.tier === id).length }))
      .filter(x => x.n > 0);
    const withCredit = credits.length > 0 && !payByCard;
    const welcome = !withCredit && promos.welcome;
    // 큰 집 추가 요금·부스트는 할인 없이 더해요. 묶음권 쿠폰은 기본 가격만 대신해요.
    const extras = extrasOf(job);
    const base = welcome ? welcomePrice(tier.id) : tier.price;
    const total = (withCredit ? 0 : base) + extras;
    const cardTotal = (promos.welcome ? welcomePrice(tier.id) : tier.price) + extras;
    const minus = (n: number) => `−${money(n)}`;
    const option = (on: boolean, title: string, sub: string, onPress: () => void) => (
      <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked: on }}
        style={{ borderWidth: 1.5, borderColor: on ? C.primary : C.line, backgroundColor: on ? C.tint : C.surface, borderRadius: 12, padding: 14, gap: 2 }}>
        <T v="body" style={{ fontWeight: '600' }}>{title}</T>
        <T v="xs">{sub}</T>
      </Pressable>
    );
    return (
      <Screen back={t('back.myRequests')}>
        <T v="h2">{t('pay.title')}</T>
        <MateCard m={m} />
        <Card>
          <KV rows={[
            [t('pay.mate'), m.name],
            [t('job.when'), `${fmtDate(job.date)} ${job.time}`],
            [t('job.service'), `${tierName} · ${t(`tier.${tier.id}.desc` as Key)}`],
            ...(withCredit || welcome || extras ? [[t('pay.price'), money(tier.price)] as [string, string]] : []),
            ...(job.surcharge ? [[t('extra.large', { n: job.bedrooms ?? '4+' }), `+${money(job.surcharge)}`] as [string, string]] : []),
            ...(job.boost ? [[t('extra.boost'), `+${money(job.boost)}`] as [string, string]] : []),
            ...(withCredit ? [[t('pay.creditLine'), minus(tier.price)] as [string, string]] : []),
            ...(welcome ? [[t('pay.welcome'), minus(+(tier.price - base).toFixed(2))] as [string, string]] : []),
          ]} />
          <Row between style={{ borderTopWidth: 1, borderTopColor: C.line, paddingTop: 12 }}>
            <T v="title">{t('pay.total')}</T>
            <T v="title">{money(total)} <Text style={{ fontSize: 12, color: C.muted }}>{t('gst')}</Text></T>
          </Row>
        </Card>
        {credits.length > 0 && (
          <View style={{ gap: 8 }} accessibilityRole="radiogroup">
            <T v="small" style={{ fontWeight: '600' }}>{t('pay.method')}</T>
            {option(withCredit, t('pay.useCredit'), t('pay.useCreditSub', { n: credits.length, date: formatFullDate(credits[0].expiresAt, lang) }), () => setPayByCard(false))}
            {option(!withCredit, t('pay.useCard'), t('pay.useCardSub', { amount: money(cardTotal) }), () => setPayByCard(true))}
          </View>
        )}
        <Callout icon={ICONS.lock}>
          <T v="small" style={{ fontWeight: '700' }}>{t('pay.escrowTitle')}</T>
          <T v="small">{t(withCredit ? 'pay.creditNote' : 'pay.escrowBody')}</T>
        </Callout>
        {withCredit && extras > 0 && <Callout>{t('pay.creditExtra', { amount: money(extras) })}</Callout>}
        <Button
          label={withCredit ? (extras > 0 ? t('pay.creditExtraButton', { amount: money(extras) }) : t('pay.creditButton'))
            : t(live ? 'pay.buttonLive' : 'pay.button', { amount: money(total) })}
          disabled={busy}
          onPress={async () => {
            setBusy(true);
            // 쿠폰 + 추가 금액은 카드 결제창을 거쳐요
            const viaCard = !withCredit || extras > 0;
            const paid = viaCard ? await bookAndPay(job.id, m.id, withCredit) : await bookWithCredit(job.id, m.id);
            setBusy(false);
            if (paid) { setPayFor(null); showToast(t(withCredit ? 'pay.creditDone' : 'pay.done', { name: m.name })); }
            else if (viaCard && paid === false) showToast(t('pay.notYet')); // null: 오류 안내가 이미 떠 있음
          }} />
        {credits.length === 0 && otherCredits.length > 0 && (
          <Callout>{t('pay.otherCredits', {
            list: otherCredits.map(x => t('pay.creditCount', { tier: t(`tier.${x.id}` as Key), n: x.n })).join(' · '),
            tier: tierName,
          })}</Callout>
        )}
        {credits.length === 0 && <Button kind="ghost" small label={t('pay.bundleTip')} onPress={() => router.push('/bundles')} />}
        <Button kind="ghost" label={t('pay.cancel')} onPress={() => setPayFor(null)} />
      </Screen>
    );
  }

  return (
    <Screen back={t('back.myRequests')}>
      <HouseBanner uri={job.photo} />
      <Pill status={job.status} />
      <T v="h2">{where}</T>
      <Progress status={job.status} />
      {!!job.editedAt && <T v="xs">✎ {t('edit.edited')} · {fmtDate(localDay(job.editedAt))}</T>}
      <Card>
        <KV rows={[
          [t('job.when'), `${fmtDate(job.date)} ${job.time}`],
          [t('job.agent'), job.agent.replace(/[·\s]/g, '') ? job.agent : t('job.agentNone')],
          ...(job.rent > 0 ? [[t('job.rent'), t('perWeek', { amount: money(job.rent) })] as [string, string]] : []),
          ...(factsLine(job, t) ? [[t('job.property'), factsLine(job, t)!] as [string, string]] : []),
          [t('job.service'), `${tierName} · ${money(jobPrice(job))} (${job.paid ? t('job.held') : t('job.unpaid')})`],
          ...(job.surcharge ? [[t('extra.large', { n: job.bedrooms ?? '4+' }), `+${money(job.surcharge)}`] as [string, string]] : []),
          ...(job.boost ? [[t('extra.boost'), `+${money(job.boost)}`] as [string, string]] : []),
          ...(job.notes ? [[t('job.notes'), job.notes] as [string, string]] : []),
          ...(prioLine(job, t) ? [[t('job.priorities'), prioLine(job, t)] as [string, string]] : []),
          ...(pref.length ? [[st('prefRow'), prefList(pref)] as [string, string]] : []),
          ...(occupantsLine(job, t) ? [[t('job.occupants'), occupantsLine(job, t)!] as [string, string]] : []),
        ]} />
      </Card>
      {job.mine && canEdit(job) && <Button kind="ghost" label={'✎ ' + t('edit.button')} onPress={() => router.push(`/edit/${job.id}`)} />}
      <ClientAuthority job={job} />

      {job.status === 'open' && (
        <>
          <T v="sec">{t('job.applicants', { n: job.applicants.length })}</T>
          {job.applicants.length === 0 && <Callout>{t('job.noApplicants')}</Callout>}
          {job.applicants.length === 0 && <BoostCard job={job} />}
          {pref.length > 0 && applicants.length > 0 && !applicants.some(mid => speaksAny(mates[mid].langs, pref)) && (
            <Callout>{st('noneMatch', { lang: prefList(pref) })}</Callout>
          )}
          {applicants.map(mid => (
            <MateCard key={mid} m={mates[mid]} pref={pref} action={<><MateReviews mateId={mid} />{job.reconfirm?.[mid]
              ? <WaitingConfirm />
              : <Button label={t('job.choose')} onPress={() => setPayFor(mid)} />}</>} />
          ))}
          <OpenCancel job={job} />
        </>
      )}

      {mate && job.status !== 'open' && (<><T v="sec">{t('job.yourMate')}</T><MateCard m={mate} /></>)}
      {mate && canChat(job) && <Button kind="ghost" label={t('chat.open', { name: mate.name }) + (hasUnread(job) ? ` · ${t('chat.new')}` : '')} onPress={() => router.push(`/chat/${job.id}`)} />}
      <ClientReschedule job={job} />
      {job.status === 'assigned' && <Callout icon={ICONS.pin}>{t('job.assignedNote')}</Callout>}
      <CancelledNote job={job} />
      {hasCall(job.tier) && job.paid && (job.status === 'assigned' || job.status === 'checked_in') && <CallSetup job={job} />}
      {job.status === 'checked_in' && job.checkIn && (
        <Callout tone="green" icon={ICONS.pin}>{t('job.onSite', { time: job.checkIn.time, note: checkinText(job.checkIn, t) })}</Callout>
      )}
      <ClientRefusal job={job} />
      {job.report && <ReportView job={job} />}

      {job.status === 'reported' && disputing && <DisputeForm job={job} onClose={() => setDisputing(false)} />}
      {job.status === 'reported' && !disputing && job.refusal?.status !== 'pending' && (
        <>
          <Callout icon={ICONS.lock}>
            {job.report?.autoConfirm
              ? t('job.confirmNoteAt', { when: `${fmtDate(job.report.autoConfirm.date)} ${job.report.autoConfirm.time}` })
              : t('job.confirmNote')}
          </Callout>
          <Button label={t('job.confirm')} disabled={busy} onPress={async () => { setBusy(true); const ok = await confirm(job.id); setBusy(false); if (ok) showToast(t('job.confirmed')); }} />
          <Button kind="danger" label={t('job.dispute')} onPress={() => setDisputing(true)} />
        </>
      )}
      <DisputeInfo job={job} who="client" />

      {job.status === 'completed' && !job.review && mate && (
        <Card>
          <T v="title">{t('job.reviewTitle', { name: mate.name })}</T>
          <StarPicker value={stars} onChange={setStars} />
          <Field label={t('job.reviewLabel')} placeholder={t('job.reviewPh')} value={text} onChangeText={setText} multiline />
          <Button label={t('job.reviewSubmit')} onPress={async () => { if (await review(job.id, stars, text)) showToast(t('job.reviewed')); }} />
        </Card>
      )}
      <ClientCancel job={job} />
      {job.review && (
        <Card>
          <T v="sec">{t('job.myReview')}</T>
          <Stars n={job.review.stars} size={18} />
          {!!job.review.text && <T v="small">{job.review.text}</T>}
        </Card>
      )}
    </Screen>
  );
}

/** Premium: 영상통화 받을 앱과 번호/이메일. 채팅에서는 연락처가 가려지므로 여기서 따로 받아 담당 Mate에게만 보여줍니다. */
function CallSetup({ job }: { job: Job }) {
  const { t, fmtDate, setCallContact, showToast } = useStore();
  const c = job.callContact;
  const [editing, setEditing] = useState(!c);
  const [app, setApp] = useState<CallApp>(c?.app ?? 'whatsapp');
  const [handle, setHandle] = useState(c?.handle ?? '');
  const [busy, setBusy] = useState(false);
  const when = `${fmtDate(job.date)} ${job.time}`;
  const appName = (a: CallApp) => t(a === 'whatsapp' ? 'call.whatsapp' : 'call.facetime');

  if (c && !editing) {
    return (
      <Card>
        <T v="sec">{t('call.title')}</T>
        <T v="small">{t('call.clientSet', { when, app: appName(c.app), handle: c.handle })}</T>
        <T v="xs">{t('call.privacy')}</T>
        <Button small kind="ghost" label={t('call.edit')} onPress={() => setEditing(true)} />
      </Card>
    );
  }
  const chip = (a: CallApp) => (
    <Pressable key={a} onPress={() => setApp(a)} accessibilityRole="radio" accessibilityState={{ checked: app === a }}
      style={{ borderWidth: 1.5, borderColor: app === a ? C.primary : C.line, backgroundColor: app === a ? C.tint : C.surface, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 14 }}>
      <T v="small" style={{ fontWeight: '600' }}>{appName(a)}</T>
    </Pressable>
  );
  return (
    <Card>
      <T v="sec">{t('call.title')}</T>
      <T v="small">{t('call.clientIntro', { when })}</T>
      <T v="small" style={{ fontWeight: '600' }}>{t('call.app')}</T>
      <View style={{ flexDirection: 'row', gap: 8 }} accessibilityRole="radiogroup">{(['whatsapp', 'facetime'] as CallApp[]).map(chip)}</View>
      <Field label={t('call.handle')} placeholder={t('call.handlePh')} value={handle} onChangeText={setHandle}
        autoCapitalize="none" keyboardType={app === 'whatsapp' ? 'phone-pad' : 'default'} />
      <T v="xs">{t('call.privacy')}</T>
      <Button label={busy ? t('loading') : t('call.save')} disabled={busy || handle.trim().length < 3} onPress={async () => {
        setBusy(true);
        const ok = await setCallContact(job.id, { app, handle: handle.trim() });
        setBusy(false);
        if (ok) { setEditing(false); showToast(t('call.saved')); }
      }} />
    </Card>
  );
}

/** 지원한 Mate가 없을 때: 등록(또는 마지막 부스트) 1시간 뒤 금액 올리고 더 넓게 다시 알리기. 올린 금액은 100% Mate 몫 */
function BoostCard({ job }: { job: Job }) {
  const { boost, showToast, t } = useStore();
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const readyAt = boostReadyAt(job);
  // 기다리는 중이면 1분마다 다시 확인
  useEffect(() => {
    if (readyAt <= now) return;
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, [readyAt, now]);

  const current = job.boost ?? 0;
  const options = BOOSTS.filter(b => b > current);
  if (options.length === 0) return <Callout tone="green">{t('boost.maxed', { amount: money(current) })}</Callout>;
  if (readyAt > now) {
    const d = new Date(readyAt);
    const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    return <Callout icon={ICONS.clock}>{t('boost.wait', { time })}</Callout>;
  }
  return (
    <Card>
      <T v="title">{t('boost.title')}</T>
      <T v="small">{t('boost.body')}</T>
      {current > 0 && <T v="xs">{t('boost.maxed', { amount: money(current) })}</T>}
      <View style={{ gap: 8 }}>
        {options.map(b => (
          <Button key={b} kind={b === options[0] ? 'primary' : 'light'} disabled={busy}
            label={t('boost.button', { amount: money(b - current) })}
            onPress={async () => {
              setBusy(true);
              const ok = await boost(job.id, b);
              setBusy(false);
              if (ok) showToast(t('boost.done', { amount: money(b - current) }));
            }} />
        ))}
      </View>
    </Card>
  );
}
