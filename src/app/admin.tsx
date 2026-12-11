// 관리자: 채팅 위반 기록 (앱 밖 거래 시도) 보기 + 계정 정지
// 관리자만 열 수 있어요. 관리자 지정은 Supabase SQL로 합니다 (docs/CHAT_GUARD_ADMIN_KO.md).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { Screen } from '@/components/screen';
import { Button, Card, Pill, Row, T } from '@/components/ui';
import { C } from '@/constants/theme';
import type { Key } from '@/lib/i18n';
import * as live from '@/lib/live';
import { useStore } from '@/lib/store';

interface Sender {
  id: string; name: string; email: string; isMate: boolean; suspended: boolean; last: string; items: live.Violation[];
}

const pad = (n: number) => String(n).padStart(2, '0');
const when = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export default function Admin() {
  const { t, live: isLive, profile, showToast } = useStore();
  const [rows, setRows] = useState<live.Violation[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try { setRows(await live.adminViolations()); }
    catch (e) { showToast(t('error', { msg: (e as Error).message })); }
    finally { setLoading(false); }
  }, [showToast, t]);

  const isAdmin = isLive && !!profile?.is_admin;
  useEffect(() => { if (isAdmin) load(); }, [isAdmin, load]);

  // 사람별로 묶기: 많이 어긴 사람 먼저
  const senders = useMemo(() => {
    const map = new Map<string, Sender>();
    for (const v of rows ?? []) {
      const s = map.get(v.senderId) ?? { id: v.senderId, name: v.senderName, email: v.senderEmail, isMate: v.senderIsMate, suspended: v.senderSuspended, last: v.at, items: [] };
      s.items.push(v);
      if (v.at > s.last) s.last = v.at;
      map.set(v.senderId, s);
    }
    return [...map.values()].sort((a, b) => b.items.length - a.items.length || b.last.localeCompare(a.last));
  }, [rows]);

  async function toggleSuspend(s: Sender) {
    setBusy(s.id);
    try {
      await live.adminSetSuspended(s.id, !s.suspended);
      setRows(rs => rs?.map(r => (r.senderId === s.id ? { ...r, senderSuspended: !s.suspended } : r)) ?? null);
      showToast(t(s.suspended ? 'admin.unsuspended' : 'admin.suspendedToast', { name: s.name || s.email }));
    } catch (e) {
      showToast(t('error', { msg: (e as Error).message }));
    } finally { setBusy(null); }
  }

  if (!isAdmin) {
    return (
      <Screen back={t('me.title')}>
        <T v="h2">{t('admin.title')}</T>
        <T v="muted">{t('admin.only')}</T>
      </Screen>
    );
  }

  return (
    <Screen back={t('me.title')}>
      <Row between>
        <T v="h2">{t('admin.title')}</T>
        <Button small kind="ghost" label={t('admin.refresh')} onPress={load} disabled={loading} />
      </Row>
      <T v="muted">{t('admin.intro')}</T>
      {loading && !rows && <ActivityIndicator color={C.primary} />}
      {rows && senders.length === 0 && <T v="muted" style={{ textAlign: 'center' }}>{t('admin.empty')}</T>}
      {rows && senders.length > 0 && <T v="xs">{t('admin.summary', { people: senders.length, n: rows.length })}</T>}

      {senders.map(s => {
        const expanded = open === s.id;
        return (
          <Card key={s.id} style={{ gap: 10 }}>
            <Pressable onPress={() => setOpen(expanded ? null : s.id)} accessibilityRole="button" accessibilityState={{ expanded }} style={{ gap: 4 }}>
              <Row between>
                <T v="title" numberOfLines={1} style={{ flex: 1 }}>{s.name || '—'}</T>
                <Pill tone={s.items.length >= 3 ? 'red' : 'amber'} label={t('admin.count', { n: s.items.length })} />
              </Row>
              <T v="muted" numberOfLines={1}>{s.email}</T>
              <Row style={{ gap: 8, flexWrap: 'wrap' }}>
                <T v="xs">{t(s.isMate ? 'admin.roleMate' : 'admin.roleClient')} · {t('admin.last', { at: when(s.last) })}</T>
                {s.suspended && <Pill tone="red" label={t('admin.suspendedPill')} />}
              </Row>
              <T v="xs" style={{ color: C.primary }}>{t(expanded ? 'admin.hide' : 'admin.show')}</T>
            </Pressable>

            {expanded && s.items.map(v => (
              <View key={v.id} style={{ borderTopWidth: 1, borderTopColor: C.line, paddingTop: 10, gap: 4 }}>
                <T v="xs">{when(v.at)}{v.jobAddress ? ` · ${v.jobAddress}` : ''}</T>
                <T v="body">{v.original}</T>
                {v.masked !== v.original && <T v="small" style={{ color: C.muted }}>{t('admin.seenAs')}: {v.masked.split('[contact hidden]').join(t('chat.hidden'))}</T>}
                <Row style={{ gap: 6, flexWrap: 'wrap' }}>
                  {v.reasons.map(r => <Pill key={r} tone="grey" label={t(`admin.reason.${r}` as Key)} />)}
                </Row>
              </View>
            ))}

            <Button small kind={s.suspended ? 'ghost' : 'danger'} disabled={busy === s.id}
              label={t(s.suspended ? 'admin.unsuspend' : 'admin.suspend')} onPress={() => toggleSuspend(s)} />
          </Card>
        );
      })}
    </Screen>
  );
}
