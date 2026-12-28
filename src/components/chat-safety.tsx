// 채팅 신고·차단 (2026-12-28 YC, 앱스토어 1.2 · Google Play UGC 정책)
// - 메뉴: 신고하기 / 차단하기(또는 차단 풀기)
// - 메시지를 길게 누르면 그 메시지 신고로 바로 열려요
// - 진행 중인 예약은 차단해도 그대로 진행돼요(취소는 의뢰 화면의 예약 취소)
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { C } from '@/constants/theme';
import type { Key } from '@/lib/i18n';
import { REPORT_REASONS, type ReportReason } from '@/lib/live';
import { useStore } from '@/lib/store';

import { Checkbox, Chip, Field } from './form';
import { Button, Callout, T } from './ui';

type Step = 'menu' | 'report' | 'block';

export function ChatSafety({ visible, onClose, name, messageId, messagePreview, active, iBlocked, onReport, onBlock }: {
  visible: boolean;
  onClose: () => void;
  /** 상대 이름 */
  name: string;
  /** 길게 눌러 고른 메시지(없으면 사람 신고) */
  messageId: string | null;
  messagePreview?: string;
  /** 예약이 아직 진행 중인지 */
  active: boolean;
  iBlocked: boolean;
  onReport: (reason: ReportReason, details: string, block: boolean) => Promise<boolean>;
  onBlock: (on: boolean) => Promise<boolean>;
}) {
  const { t, showToast } = useStore();
  // 열 때마다 새로 만들어져요(부르는 쪽에서 key를 줌) → 처음 상태에서 시작
  const [step, setStep] = useState<Step>(messageId ? 'report' : 'menu');
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(false);
  const [busy, setBusy] = useState(false);

  async function sendReport() {
    if (!reason) return;
    setBusy(true);
    const ok = await onReport(reason, details.trim(), alsoBlock && !iBlocked);
    setBusy(false);
    if (ok) { showToast(t('rep.sent')); onClose(); }
  }
  async function toggleBlock(on: boolean) {
    setBusy(true);
    const ok = await onBlock(on);
    setBusy(false);
    if (ok) { showToast(t(on ? 'blk.done' : 'blk.undone', { name })); onClose(); }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.dim} onPress={onClose} accessibilityLabel={t('rep.cancel')}>
        <Pressable style={styles.box} onPress={() => {}}>
          <ScrollView contentContainerStyle={{ gap: 12 }} keyboardShouldPersistTaps="handled">
            {step === 'menu' && (
              <>
                <T v="title">{t('chat.menu')}</T>
                <Button label={t('rep.title', { name })} kind="ghost" onPress={() => setStep('report')} />
                {iBlocked
                  ? <Button label={t('chat.unblock')} kind="ghost" disabled={busy} onPress={() => toggleBlock(false)} />
                  : <Button label={t('chat.block', { name })} kind="danger" onPress={() => setStep('block')} />}
                <T v="xs">{t('chat.reportMsgHint')}</T>
                <Button label={t('rep.cancel')} kind="ghost" small onPress={onClose} />
              </>
            )}

            {step === 'report' && (
              <>
                <T v="title">{messageId ? t('rep.msgTitle') : t('rep.title', { name })}</T>
                {!!messagePreview && (
                  <View style={styles.quote}><T v="small" numberOfLines={4}>{messagePreview}</T></View>
                )}
                <T v="small" style={{ fontWeight: '700' }}>{t('rep.why')}</T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {REPORT_REASONS.map(r => (
                    <Chip key={r} label={t(`rep.r.${r}` as Key)} on={reason === r} onPress={() => setReason(reason === r ? null : r)} />
                  ))}
                </View>
                <Field value={details} onChangeText={v => setDetails(v.slice(0, 1000))} multiline placeholder={t('rep.details')} />
                {!iBlocked && <Checkbox checked={alsoBlock} onChange={setAlsoBlock} label={t('rep.alsoBlock', { name })} />}
                <T v="xs">{t('rep.privacy')}</T>
                <Button label={t('rep.send')} disabled={!reason || busy} onPress={sendReport} />
                <Button label={t('rep.cancel')} kind="ghost" small onPress={onClose} disabled={busy} />
              </>
            )}

            {step === 'block' && (
              <>
                <T v="title">{t('blk.title', { name })}</T>
                <T v="body">{t('blk.body')}</T>
                {active && <Callout tone="amber">{t('blk.active')}</Callout>}
                <Button label={t('blk.confirm')} kind="danger" disabled={busy} onPress={() => toggleBlock(true)} />
                <Button label={t('rep.cancel')} kind="ghost" small onPress={onClose} disabled={busy} />
              </>
            )}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  dim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  box: { width: '100%', maxWidth: 440, maxHeight: '90%', backgroundColor: C.surface, borderRadius: 16, padding: 20 },
  quote: { borderLeftWidth: 3, borderLeftColor: C.line, paddingLeft: 10 },
});
