// 관리자: 채팅 신고 (2026-12-28 YC). 스토어 규칙상 신고는 24시간 안에 확인해 주세요.
// 관리자만 열 수 있어요 (profiles.is_admin). 데이터는 supabase_chat_report_block.sql 의 admin_chat_reports 함수가 줘요.
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Field } from '@/components/form';
import { Screen } from '@/components/screen';
import { Button, Card, KV, Pill, Row, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { HIDDEN } from '@/lib/chat';
import type { Key } from '@/lib/i18n';
import * as live from '@/lib/live';
import { useStore } from '@/lib/store';

const pad = (n: number) => String(n).padStart(2, '0');
const when = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export default function AdminReports() {
  const { t, live: isLive, profile, showToast } = useStore();
  const [rows, setRows] = useState<live.AdminChatReport[] | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try { setRows(await live.adminChatReports()); }
    catch (e) {
      const msg = (e as Error).message;
      showToast(/admin_chat_reports|schema cache|function/i.test(msg) ? t('adminCR.needSql') : t('error', { msg }));
    }
    finally { setLoading(false); }
  }, [showToast, t]);

  const isAdmin = isLive && !!profile?.is_admin;
  useEffect(() => { if (isAdmin) load(); }, [isAdmin, load]);

  if (!isAdmin) {
    return (
      <Screen back={t('me.title')}>
        <T v="h2">{t('adminCR.title')}</T>
        <T v="muted">{t('admin.only')}</T>
      </Screen>
    );
  }
  const openCount = rows?.filter(r => r.status === 'open').length ?? 0;
  return (
    <Screen back={t('me.title')}>
      <Row between>
        <T v="h2">{t('adminCR.title')}</T>
        <Button small kind="ghost" label={t('admin.refresh')} onPress={load} disabled={loading} />
      </Row>
      <T v="muted">{t('adminCR.intro')}</T>
      {loading && !rows && <ActivityIndicator color={C.primary} />}
      {rows && rows.length === 0 && <T v="muted" style={{ textAlign: 'center' }}>{t('adminCR.empty')}</T>}
      {rows && rows.length > 0 && <T v="xs">{t('adminCR.summary', { open: openCount, n: rows.length })}</T>}
      {rows?.map(r => <ReportCard key={r.id} r={r} onChanged={load} />)}
    </Screen>
  );
}

function ReportCard({ r, onChanged }: { r: live.AdminChatReport; onChanged: () => void }) {
  const { t, showToast } = useStore();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const isOpen = r.status === 'open';

  async function resolve(action: 'hidden' | 'suspended' | 'none') {
    setBusy(true);
    try {
      await live.adminResolveChatReport(r.id, action, note.trim());
      showToast(t(`adminCR.toast.${action}` as Key));
      onChanged();
    } catch (e) { showToast(t('error', { msg: (e as Error).message })); }
    finally { setBusy(false); }
  }

  const msg = r.messageId
    ? (r.messageBody ? r.messageBody.split(HIDDEN).join(t('chat.hidden')) : r.hasImage ? t('adminCR.photo') : '—')
    : t('adminCR.person');
  return (
    <Card style={{ gap: 8 }}>
      <Row between>
        <T v="title" style={{ flex: 1 }}>{t(`rep.r.${r.reason}` as Key)}</T>
        <Pill tone={isOpen ? 'red' : 'grey'} label={isOpen ? t('adminCR.open') : t(`adminCR.action.${r.action ?? 'none'}` as Key)} />
      </Row>
      <T v="xs">{when(r.at)}{r.jobAddress ? ` · ${r.jobAddress}` : ''}</T>
      <View style={{ borderLeftWidth: 3, borderLeftColor: C.line, paddingLeft: 10 }}>
        <T v="body">{msg}</T>
        {r.messageRemoved && <T v="xs" style={{ color: C.muted }}>{t('adminCR.removedNote')}</T>}
      </View>
      {!!r.details && <T v="small">“{r.details}”</T>}
      <KV rows={[
        [t('adminCR.reporter'), `${r.reporterName || '—'} (${t(r.reporterIsClient ? 'admin.roleClient' : 'admin.roleMate')}) · ${r.reporterEmail}`],
        [t('adminCR.reported'), `${r.reportedName || '—'} (${t(r.reporterIsClient ? 'admin.roleMate' : 'admin.roleClient')}) · ${r.reportedEmail}`],
        [t('adminCR.total'), t('adminCR.totalVal', { n: r.reportedTotal })],
        [t('adminCR.blocked'), t(r.alsoBlocked ? 'adminCR.yes' : 'adminCR.no')],
        ...(r.reportedSuspended ? [[t('admin.suspendedPill'), '✓'] as [string, string]] : []),
        ...(!isOpen && r.adminNote ? [[t('adminCR.note'), r.adminNote] as [string, string]] : []),
      ]} />
      {isOpen && (
        <View style={{ gap: 8 }}>
          <Field value={note} onChangeText={v => setNote(v.slice(0, 1000))} placeholder={t('adminCR.notePh')} />
          {!!r.messageId && !r.messageRemoved && <Button small kind="ghost" label={t('adminCR.hide')} disabled={busy} onPress={() => resolve('hidden')} />}
          {!r.reportedSuspended && <Button small kind="danger" label={t('adminCR.suspend')} disabled={busy} onPress={() => resolve('suspended')} />}
          <Button small kind="ghost" label={t('adminCR.dismiss')} disabled={busy} onPress={() => resolve('none')} />
        </View>
      )}
    </Card>
  );
}
