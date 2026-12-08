// 의뢰인 ↔ 배정된 Mate 채팅
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Screen } from '@/components/screen';
import { Callout, ICONS, T } from '@/components/ui';
import { C, F, R } from '@/constants/theme';
import { CHAT_DAYS_AFTER_DONE, HIDDEN, canChat, chatWritable, useChat, type Message } from '@/lib/chat';
import { setOpenScreen } from '@/lib/push';
import { useJob, useStore } from '@/lib/store';
import { Text } from '@/components/text';

export default function Chat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const job = useJob(id);
  const { mates, mode, live, t, fmtDate, markChatRead } = useStore();
  const { messages, loading, send, myId } = useChat(job);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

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
  const open = chatWritable(job);

  async function submit() {
    if (!text.trim() || sending) return;
    setSending(true);
    const ok = await send(text);
    setSending(false);
    if (ok) setText('');
  }

  const footer = open ? (
    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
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
      <Pressable onPress={submit} disabled={!text.trim() || sending} accessibilityRole="button"
        style={[styles.send, (!text.trim() || sending) && { opacity: 0.45 }]}>
        <Text style={{ color: '#fff', fontWeight: '700' }}>{t('chat.send')}</Text>
      </Pressable>
    </View>
  ) : undefined;

  return (
    <Screen back={t('back.list')} footer={footer} stickToBottom>
      <View>
        <T v="h2">{otherName}</T>
        <T v="muted">{job.address}, {job.suburb} · {fmtDate(job.date)} {job.time}</T>
      </View>
      <Callout icon={ICONS.lock}>{t('chat.safety')}</Callout>
      {!open && <Callout tone="amber">{canChat(job) ? t('chat.closedDone', { days: CHAT_DAYS_AFTER_DONE }) : t('chat.closed')}</Callout>}
      {loading && <ActivityIndicator color={C.primary} />}
      {!loading && messages.length === 0 && open && <T v="muted" style={{ textAlign: 'center' }}>{t('chat.empty', { name: otherName })}</T>}
      <View style={{ gap: 6 }}>
        {messages.map((m, i) => {
          const showDay = i === 0 || localDay(m.at) !== localDay(messages[i - 1].at);
          return (
            <View key={m.id} style={{ gap: 6 }}>
              {showDay && <T v="xs" style={{ textAlign: 'center', marginTop: 6 }}>{fmtDate(localDay(m.at))}</T>}
              <Bubble m={m} mine={m.senderId === myId} hidden={t('chat.hidden')} />
            </View>
          );
        })}
      </View>
    </Screen>
  );
}

const pad = (n: number) => String(n).padStart(2, '0');
const localDay = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const localTime = (iso: string) => { const d = new Date(iso); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };

function Bubble({ m, mine, hidden }: { m: Message; mine: boolean; hidden: string }) {
  return (
    <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
      <Text style={{ color: mine ? '#fff' : C.fg, fontSize: 15, lineHeight: 21 }}>{m.body.split(HIDDEN).join(hidden)}</Text>
      <Text style={{ color: mine ? 'rgba(255,255,255,0.75)' : C.muted, fontSize: 11, alignSelf: 'flex-end' }}>{localTime(m.at)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  input: { flex: 1, maxHeight: 120, borderWidth: 1, borderColor: C.line, backgroundColor: C.bg, borderRadius: R.input, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: C.fg, fontFamily: F.regular },
  send: { backgroundColor: C.primary, borderRadius: R.input, paddingHorizontal: 16, paddingVertical: 11 },
  bubble: { maxWidth: '80%', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8, gap: 2 },
  mine: { alignSelf: 'flex-end', backgroundColor: C.primary, borderBottomRightRadius: 4 },
  theirs: { alignSelf: 'flex-start', backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, borderBottomLeftRadius: 4 },
});
