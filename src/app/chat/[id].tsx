// 의뢰인 ↔ 배정된 Mate 채팅
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Modal, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ChatSafety } from '@/components/chat-safety';
import { Screen } from '@/components/screen';
import { Button, Callout, ICONS, Icon, T } from '@/components/ui';
import { C, F, R } from '@/constants/theme';
import { CHAT_DAYS_AFTER_DONE, HIDDEN, REMOVED, canChat, chatWritable, useChat, type Message } from '@/lib/chat';
import { setOpenScreen } from '@/lib/push';
import { useJob, useStore } from '@/lib/store';
import { Text } from '@/components/text';

export default function Chat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const job = useJob(id);
  const { mates, mode, live, t, fmtDate, markChatRead, profile } = useStore();
  const { messages, loading, send, myId, warning, dismissWarning, blockState, setBlocked, report } = useChat(job);
  // 신고·차단 창: null = 닫힘, '' = 사람 신고/메뉴, 그 외 = 길게 누른 메시지 id
  const [safety, setSafety] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null); // 보내기 전 고른 사진
  const [viewing, setViewing] = useState<string | null>(null); // 크게 보는 사진

  // 채팅을 열었거나 새 메시지가 오면 읽음으로 표시
  const latest = messages.at(-1)?.at;
  useEffect(() => { if (id) markChatRead(id, latest); }, [id, latest, markChatRead]);

  // 이 채팅을 보고 있는 동안에는 같은 채팅의 알림 배너를 띄우지 않습니다.
  useFocusEffect(useCallback(() => {
    setOpenScreen(`/chat/${id}`);
    return () => setOpenScreen(null);
  }, [id]));

  if (!job) return <Screen back={t('back.list')}><T v="muted">{t('job.notFound')}</T></Screen>;
  // 내가 의뢰인이면 상대는 Mate, 아니면 의뢰인
  const iAmClient = live ? !!job.mine : mode === 'requester';
  const otherName = iAmClient ? mates[job.mateId ?? '']?.name ?? 'Mate' : job.requester || t('task.client');
  const open = chatWritable(job) && !blockState.blocked;
  const active = ['assigned', 'checked_in', 'reported', 'disputed'].includes(job.status);
  const picked = safety ? messages.find(m => m.id === safety) : undefined;

  const canSend = (!!text.trim() || !!photo) && !sending;

  async function submit() {
    if (!canSend) return;
    setSending(true);
    const ok = await send(text, photo ?? undefined);
    setSending(false);
    if (ok) { setText(''); setPhoto(null); }
  }

  /** 사진 고르기: 휴대폰은 카메라/앨범 선택, 웹은 파일 선택 */
  async function pick(camera: boolean) {
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.6 };
    if (camera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return;
    }
    const res = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (!res.canceled && res.assets[0]) setPhoto(res.assets[0].uri);
  }

  const footer = blockState.blocked && chatWritable(job)
    ? <Callout tone="amber" icon={ICONS.lock}>{blockState.iBlocked ? t('chat.iBlocked', { name: otherName }) : t('chat.blocked')}</Callout>
    : open && profile?.suspended ? <Callout tone="amber" icon={ICONS.lock}>{t('chat.suspended')}</Callout> : open ? (
    <View style={{ gap: 8 }}>
    {photo && (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Image source={{ uri: photo }} style={styles.preview} />
        <Pressable onPress={() => setPhoto(null)} accessibilityRole="button" accessibilityLabel={t('chat.removePhoto')} hitSlop={8}>
          <Text style={{ color: C.muted, fontSize: 13 }}>✕ {t('chat.removePhoto')}</Text>
        </Pressable>
      </View>
    )}
    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
      <Pressable onPress={() => pick(false)} accessibilityRole="button" accessibilityLabel={t('chat.addPhoto')} style={styles.iconBtn}>
        <Icon name={ICONS.camera} color={C.primary} size={22} />
      </Pressable>
      {Platform.OS !== 'web' && (
        <Pressable onPress={() => pick(true)} accessibilityRole="button" accessibilityLabel={t('chat.takePhoto')} style={styles.iconBtn}>
          <Text style={{ color: C.primary, fontSize: 12, fontWeight: '700' }}>{t('chat.cameraShort')}</Text>
        </Pressable>
      )}
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder={t('chat.ph')}
        placeholderTextColor={C.muted}
        multiline
        maxLength={2000}
        style={styles.input}
        accessibilityLabel={t('chat.ph')}
        onSubmitEditing={submit}
        submitBehavior="submit"
      />
      <Pressable onPress={submit} disabled={!canSend} accessibilityRole="button"
        style={[styles.send, !canSend && { opacity: 0.45 }]}>
        {sending ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '700' }}>{t('chat.send')}</Text>}
      </Pressable>
    </View>
    </View>
  ) : undefined;

  return (
    <Screen back={t('back.list')} footer={footer} stickToBottom>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <T v="h2">{otherName}</T>
          <T v="muted">{job.address}, {job.suburb} · {fmtDate(job.date)} {job.time}</T>
        </View>
        {canChat(job) && (
          <Pressable onPress={() => setSafety('')} accessibilityRole="button" accessibilityLabel={t('chat.menu')} hitSlop={8} style={styles.menuBtn}>
            <Text style={{ color: C.muted, fontSize: 13, fontWeight: '600' }}>{t('chat.menuShort')}</Text>
          </Pressable>
        )}
      </View>
      <Callout icon={ICONS.lock}>{t('chat.safety')}</Callout>
      {/* 차단으로 막힌 채팅은 아래 입력창 자리의 차단 안내만 보여요. 이 안내는 취소됐거나 완료 7일이 지났을 때만 */}
      {!chatWritable(job) && <Callout tone="amber">{canChat(job) ? t('chat.closedDone', { days: CHAT_DAYS_AFTER_DONE }) : t('chat.closed')}</Callout>}
      {loading && <ActivityIndicator color={C.primary} />}
      {!loading && messages.length === 0 && open && <T v="muted" style={{ textAlign: 'center' }}>{t('chat.empty', { name: otherName })}</T>}
      <View style={{ gap: 6 }}>
        {messages.map((m, i) => {
          const showDay = i === 0 || localDay(m.at) !== localDay(messages[i - 1].at);
          return (
            <View key={m.id} style={{ gap: 6 }}>
              {showDay && <T v="xs" style={{ textAlign: 'center', marginTop: 6 }}>{fmtDate(localDay(m.at))}</T>}
              <Bubble m={m} mine={m.senderId === myId} hidden={t('chat.hidden')} removed={t('chat.removed')} onOpen={setViewing}
                onReport={m.senderId !== myId && m.body !== REMOVED ? () => setSafety(m.id) : undefined} reportLabel={t('rep.msgTitle')} />
            </View>
          );
        })}
      </View>
      {/* 앱 밖 거래 경고 (보낸 사람에게만) */}
      <Modal visible={warning !== null} transparent animationType="fade" onRequestClose={dismissWarning}>
        <View style={styles.dim}>
          <View style={styles.warnBox} accessibilityRole="alert">
            <Icon name={ICONS.lock} color={C.amber} size={28} />
            <T v="title" style={{ textAlign: 'center' }}>{t('chat.warnTitle')}</T>
            <T v="body">{t('chat.warnBody')}</T>
            {!!warning && <T v="small" style={{ color: C.amber, fontWeight: '700' }}>{t(warning >= 3 ? 'chat.warnCountFinal' : 'chat.warnCount', { n: warning })}</T>}
            <Button label={t('chat.warnOk')} onPress={dismissWarning} />
          </View>
        </View>
      </Modal>
      {/* 신고·차단 */}
      {safety !== null && <ChatSafety key={safety} visible onClose={() => setSafety(null)} name={otherName}
        messageId={picked?.id ?? null} messagePreview={picked ? (picked.body || (picked.imageUri ? '📷' : '')).split(HIDDEN).join(t('chat.hidden')) : undefined}
        active={active} iBlocked={blockState.iBlocked}
        onReport={(reason, details, block) => report(picked?.id ?? null, reason, details, block)}
        onBlock={setBlocked} />}
      {/* 사진 크게 보기 */}
      <Modal visible={!!viewing} transparent animationType="fade" onRequestClose={() => setViewing(null)}>
        <Pressable style={styles.viewer} onPress={() => setViewing(null)} accessibilityRole="button" accessibilityLabel={t('chat.closePhoto')}>
          {viewing && <Image source={{ uri: viewing }} style={{ width: '100%', height: '85%' }} resizeMode="contain" />}
          <Text style={{ color: '#fff', marginTop: 12 }}>{t('chat.closePhoto')}</Text>
        </Pressable>
      </Modal>
    </Screen>
  );
}

const pad = (n: number) => String(n).padStart(2, '0');
const localDay = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const localTime = (iso: string) => { const d = new Date(iso); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };

function Bubble({ m, mine, hidden, removed, onOpen, onReport, reportLabel }: {
  m: Message; mine: boolean; hidden: string; removed: string; onOpen: (uri: string) => void; onReport?: () => void; reportLabel: string;
}) {
  if (m.body === REMOVED) {
    return (
      <View style={[styles.bubble, mine ? styles.mine : styles.theirs, { opacity: 0.6 }]}>
        <Text style={{ color: mine ? '#fff' : C.muted, fontSize: 14, fontStyle: 'italic' }}>{removed}</Text>
      </View>
    );
  }
  // 상대 메시지는 길게 누르면 신고할 수 있어요
  return (
    <Pressable onLongPress={onReport} delayLongPress={400} disabled={!onReport}
      accessibilityActions={onReport ? [{ name: 'longpress', label: reportLabel }] : undefined}
      onAccessibilityAction={e => { if (e.nativeEvent.actionName === 'longpress') onReport?.(); }}
      style={[styles.bubble, mine ? styles.mine : styles.theirs, !!m.imageUri && { padding: 4 }]}>
      {m.imageUri && (
        <Pressable onPress={() => onOpen(m.imageUri!)} accessibilityRole="imagebutton">
          <Image source={{ uri: m.imageUri }} style={styles.photo} resizeMode="cover" />
        </Pressable>
      )}
      {!!m.body && <Text style={{ color: mine ? '#fff' : C.fg, fontSize: 15, lineHeight: 21, paddingHorizontal: m.imageUri ? 8 : 0 }}>{m.body.split(HIDDEN).join(hidden)}</Text>}
      <Text style={{ color: mine ? 'rgba(255,255,255,0.75)' : C.muted, fontSize: 11, alignSelf: 'flex-end', paddingHorizontal: m.imageUri ? 8 : 0 }}>{localTime(m.at)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  input: { flex: 1, maxHeight: 120, borderWidth: 1, borderColor: C.line, backgroundColor: C.bg, borderRadius: R.input, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: C.fg, fontFamily: F.regular },
  iconBtn: { borderWidth: 1, borderColor: C.line, backgroundColor: C.surface, borderRadius: R.input, paddingHorizontal: 10, height: 44, alignItems: 'center', justifyContent: 'center' },
  preview: { width: 56, height: 56, borderRadius: 8, backgroundColor: C.line },
  photo: { width: 220, height: 220, borderRadius: 12, backgroundColor: C.line },
  viewer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  dim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  warnBox: { width: '100%', maxWidth: 420, backgroundColor: C.surface, borderRadius: 16, padding: 20, gap: 12, alignItems: 'stretch' },
  menuBtn: { borderWidth: 1, borderColor: C.line, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  send: { backgroundColor: C.primary, borderRadius: R.input, paddingHorizontal: 16, paddingVertical: 11 },
  bubble: { maxWidth: '80%', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8, gap: 2 },
  mine: { alignSelf: 'flex-end', backgroundColor: C.primary, borderBottomRightRadius: 4 },
  theirs: { alignSelf: 'flex-start', backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, borderBottomLeftRadius: 4 },
});
