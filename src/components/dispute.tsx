// 문제 제기: 의뢰인 양식(카테고리 선택 → 내용 입력)과, 접수된 내용·처리 결과 보기
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Image, Linking, Platform, Pressable, View } from 'react-native';

import { Field } from '@/components/form';
import { Button, Callout, Card, ICONS, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { DISPUTE_CATEGORIES, hasCall, money, type Dispute, type DisputeCategory, type Job } from '@/lib/domain';
import type { Key } from '@/lib/i18n';
import { useStore } from '@/lib/store';

export const MIN_DISPUTE_CHARS = 10;

export function DisputeForm({ job, onClose }: { job: Job; onClose: () => void }) {
  const { t, dispute, showToast } = useStore();
  const [cat, setCat] = useState<DisputeCategory | null>(null);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  // 영상통화 항목은 영상통화가 있는 등급(Premium)에서만
  const cats = DISPUTE_CATEGORIES.filter(c => c !== 'no_call' || hasCall(job.tier));
  const ready = !!cat && details.trim().length >= MIN_DISPUTE_CHARS;

  return (
    <Card style={{ gap: 12 }}>
      <T v="title">{t('dispute.title')}</T>
      <T v="small" style={{ fontWeight: '600' }}>{t('dispute.step1')}</T>
      <View style={{ gap: 8 }} accessibilityRole="radiogroup">
        {cats.map(c => {
          const on = cat === c;
          return (
            <Pressable key={c} onPress={() => setCat(c)} accessibilityRole="radio" accessibilityState={{ checked: on }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1.5, borderColor: on ? C.primary : C.line, backgroundColor: on ? C.tint : C.surface, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14 }}>
              <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: on ? C.primary : C.line, alignItems: 'center', justifyContent: 'center' }}>
                {on && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.primary }} />}
              </View>
              <T v="body" style={{ flex: 1, fontWeight: on ? '600' : '400' }}>{t(`dispute.cat.${c}` as Key)}</T>
            </Pressable>
          );
        })}
      </View>

      {cat && (
        <>
          <T v="small" style={{ fontWeight: '600' }}>{t('dispute.step2')}</T>
          <Field placeholder={t(`dispute.ph.${cat}` as Key)} value={details} onChangeText={setDetails} multiline
            maxLength={2000} hint={t('dispute.hint')} style={{ minHeight: 120 }} />
        </>
      )}

      <Callout icon={ICONS.lock}>{t('dispute.holdNote')}</Callout>
      <Button kind="danger" label={busy ? t('loading') : t('dispute.submit')} disabled={!ready || busy} onPress={async () => {
        if (!cat) return;
        setBusy(true);
        const ok = await dispute(job.id, cat, details.trim());
        setBusy(false);
        if (ok) { showToast(t('dispute.sent')); onClose(); }
      }} />
      <Button kind="ghost" label={t('dispute.back')} onPress={onClose} />
    </Card>
  );
}

/** 접수된 문제 제기 내용, 보완 단계, 결과. who: 의뢰인 화면이면 'client', Mate 화면이면 'mate' */
export function DisputeInfo({ job, who }: { job: Job; who: 'client' | 'mate' }) {
  const { t, lang } = useStore();
  const d = job.dispute;
  const open = job.status === 'disputed';
  if (!d && !open) return null;
  const st = d?.status ?? 'open';
  const due = d?.fixDueAt ? whenLocal(d.fixDueAt, lang) : '';

  const outcome = st === 'released' ? t('dispute.released')
    : st === 'partial' ? t(who === 'mate' ? 'dispute.partialMate' : 'dispute.partial', { pct: d?.refundPct ?? 0, amount: money((d?.refundCents ?? 0) / 100) })
    : st === 'refunded' ? t(who === 'mate' ? 'dispute.refundedMate' : 'dispute.refunded')
    : null;

  return (
    <>
      {open && st === 'open' && (
        <Callout tone="amber">
          {who === 'mate' && <T v="small" style={{ fontWeight: '700' }}>{t('dispute.mateTitle')}</T>}
          <T v="small">{t(who === 'mate' ? 'dispute.mateNote' : 'dispute.reviewNote')}</T>
        </Callout>
      )}
      {open && st === 'fix_requested' && who === 'client' && <Callout tone="amber">{t('dispute.fixAskedClient', { due })}</Callout>}
      {open && st === 'fix_submitted' && (
        <Callout tone="green">{t(who === 'mate' ? 'dispute.fixSentMate' : 'dispute.fixSentClient')}</Callout>
      )}
      {outcome && (
        <Callout tone={st === 'released' || who === 'client' ? 'green' : 'amber'}>
          <T v="small" style={{ fontWeight: '700' }}>{outcome}</T>
          {!!d?.adminNote && <T v="small">{t('dispute.adminNote', { note: d.adminNote })}</T>}
        </Callout>
      )}
      {d && (
        <Card style={{ gap: 6 }}>
          <T v="sec">{who === 'mate' ? t('dispute.title') : t('dispute.yours')}</T>
          <T v="body" style={{ fontWeight: '600' }}>{t(`dispute.cat.${d.category}` as Key)}</T>
          {!!d.details && <T v="small">{d.details}</T>}
        </Card>
      )}
      {open && st === 'fix_requested' && who === 'mate' && d && <FixForm job={job} />}
      {d && (d.fixNote || (d.fixPhotos?.length ?? 0) > 0) && <FixView d={d} />}
    </>
  );
}

/** Mate: 관리자의 보완 요청에 메모·사진으로 답하기 */
function FixForm({ job }: { job: Job }) {
  const { t, lang, submitFix, showToast } = useStore();
  const d = job.dispute!;
  const [note, setNote] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const overdue = !!d.fixDueAt && Date.parse(d.fixDueAt) < Date.now();

  async function pick(camera: boolean) {
    if (camera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) { showToast(t('video.permission')); return; }
    }
    const res = camera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.6 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, quality: 0.6, selectionLimit: 12 });
    if (res.canceled) return;
    setPhotos(ps => [...ps, ...res.assets.map(a => a.uri)].slice(0, 12));
  }

  return (
    <Card style={{ gap: 10, borderColor: C.accent, borderWidth: 1.5 }}>
      <T v="title">{t('dispute.fixTitle')}</T>
      {!!d.fixRequest && (
        <View style={{ backgroundColor: C.tint, borderRadius: 10, padding: 12, gap: 2 }}>
          <T v="xs">{t('dispute.fixFromTeam')}</T>
          <T v="body">{d.fixRequest}</T>
        </View>
      )}
      {!!d.fixDueAt && <T v="small" style={{ fontWeight: '600', color: overdue ? C.red : C.fg }}>{t('dispute.fixDue', { due: whenLocal(d.fixDueAt, lang) })}</T>}
      <T v="xs">{t('dispute.fixHow')}</T>
      <Field label={t('dispute.fixNote')} placeholder={t('dispute.fixNotePh')} value={note} onChangeText={setNote} multiline maxLength={4000} />
      {photos.length > 0 && <Thumbs uris={photos} />}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {Platform.OS !== 'web' && <View style={{ flex: 1 }}><Button small kind="ghost" label={t('dispute.fixCamera')} onPress={() => pick(true)} /></View>}
        <View style={{ flex: 1 }}><Button small kind="ghost" label={t('dispute.fixLibrary')} onPress={() => pick(false)} /></View>
      </View>
      <Button label={busy ? t('loading') : t('dispute.fixSubmit')} disabled={busy || (note.trim().length < 5 && photos.length === 0)} onPress={async () => {
        setBusy(true);
        const ok = await submitFix(job.id, note.trim(), photos);
        setBusy(false);
        if (ok) showToast(t('dispute.fixSentToast'));
      }} />
    </Card>
  );
}

function FixView({ d }: { d: Dispute }) {
  const { t, lang } = useStore();
  return (
    <Card style={{ gap: 8 }}>
      <T v="sec">{t('dispute.fixAdded')}</T>
      {!!d.fixAt && <T v="xs">{whenLocal(d.fixAt, lang)}</T>}
      {!!d.fixNote && <T v="body">{d.fixNote}</T>}
      {(d.fixPhotos?.length ?? 0) > 0 && <Thumbs uris={d.fixPhotos!} />}
    </Card>
  );
}

export function Thumbs({ uris }: { uris: string[] }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {uris.map((u, i) => (
        <Pressable key={u + i} onPress={() => Linking.openURL(u).catch(() => {})}>
          <Image source={{ uri: u }} style={{ width: 88, height: 88, borderRadius: 8, backgroundColor: C.line }} />
        </Pressable>
      ))}
    </View>
  );
}

const pad2 = (n: number) => String(n).padStart(2, '0');
/** ISO 시각 → "12/15 14:30" (기기 시간대) */
export function whenLocal(iso: string, lang: string) {
  const d = new Date(iso);
  return lang === 'ko' || lang === 'ja' || lang === 'zh'
    ? `${d.getMonth() + 1}/${d.getDate()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`
    : `${d.getDate()}/${d.getMonth() + 1} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}
