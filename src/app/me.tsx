// 내 정보: 이름·이메일, 언어, 약관, 로그아웃 (상단 오른쪽 사람 아이콘으로 열기)
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { FeeTierRow } from '@/components/fee-tier';
import { Checkbox, Chip } from '@/components/form';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { Button, Card, ICONS, Icon, Row, T } from '@/components/ui';
import { C, F } from '@/constants/theme';
import { SPOKEN, type SpokenId } from '@/lib/domain';
import { LANGS, type Key } from '@/lib/i18n';
import { LEGAL_IDS } from '@/lib/legal';
import { deleteAccount } from '@/lib/live';
import { SPOKEN_NATIVE, useSpokenT } from '@/lib/spoken';
import { useStore } from '@/lib/store';

export default function Me() {
  const { t, lang, setLang, live, session, profile, mates, meId, isMate, signOut, mode, setMode, roles, addRole, setMateLangs, showToast, setJobEmail, setChatEmail } = useStore();
  const [adding, setAdding] = useState(false);
  /** 가입 때 고르지 않은 역할 켜기 → 그 역할 첫 화면으로 */
  async function startRole(r: 'client' | 'mate') {
    setAdding(true);
    const ok = await addRole(r);
    setAdding(false);
    if (!ok) return;
    showToast(t('role.added'));
    setMode(r === 'mate' ? 'mate' : 'requester');
    router.replace(r === 'mate' ? '/jobs' : '/');
  }
  const st = useSpokenT();
  const myLangs: SpokenId[] = (live ? profile?.mateLangs : mates[meId]?.langs) ?? [];
  const [saving, setSaving] = useState(false);
  const [askDelete, setAskDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  async function doDelete() {
    setDeleting(true);
    try {
      await deleteAccount();
      showToast(t('del.done'));
      await signOut().catch(() => {});
      router.replace('/');
    } catch (e) {
      const code = (e as { details?: { code?: string } }).details?.code;
      showToast(code === 'active_jobs' ? t('del.active') : t('error', { msg: (e as Error).message }));
    } finally {
      setDeleting(false);
      setAskDelete(false);
    }
  }
  async function toggleSpoken(l: SpokenId) {
    const next = myLangs.includes(l) ? myLangs.filter(x => x !== l) : [...myLangs, l];
    if (!next.length) { showToast(st('needOne')); return; }
    setSaving(true);
    if (await setMateLangs(SPOKEN.filter(x => next.includes(x)))) showToast(st('saved'));
    setSaving(false);
  }
  const name = live ? profile?.full_name || session?.user.email?.split('@')[0] || '' : 'Minji';
  const email = live ? session?.user.email ?? '' : t('me.demoEmail');
  const initials = name.split(/\s+/).filter(Boolean).map(w => w[0]?.toUpperCase()).slice(0, 2).join('') || '?';
  const mateName = !live ? mates[meId]?.name : undefined;

  return (
    <Screen back={t(mode === 'requester' ? 'tab.home' : 'tab.jobs' as Key)}>
      <T v="h2">{t('me.title')}</T>
      <Card>
        <Row style={{ gap: 14 }}>
          <View style={styles.avatar}><Text style={styles.initials}>{initials}</Text></View>
          <View style={{ flex: 1, gap: 2 }}>
            <T v="title" numberOfLines={1}>{name}</T>
            <T v="muted" numberOfLines={1}>{email}</T>
            <T v="xs">{t(roles.length > 1 ? 'me.roleMate' : roles[0] === 'mate' ? 'me.roleMateOnly' : 'me.roleClient')}{mateName ? ` · Mate: ${mateName}` : ''}</T>
          </View>
        </Row>
      </Card>
      {isMate && <FeeTierRow />}

      {live && !roles.includes('mate') && (
        <Card>
          <T v="title">{t('role.addMateTitle')}</T>
          <T v="muted">{t('role.addMateBody')}</T>
          <Button label={t('role.addMateBtn')} disabled={adding} onPress={() => startRole('mate')} />
        </Card>
      )}
      {live && !roles.includes('client') && (
        <Card>
          <T v="title">{t('role.addClientTitle')}</T>
          <T v="muted">{t('role.addClientBody')}</T>
          <Button label={t('role.addClientBtn')} disabled={adding} onPress={() => startRole('client')} />
        </Card>
      )}

      <T v="sec">{t('me.language')}</T>
      <View style={styles.langs} accessibilityRole="radiogroup">
        {LANGS.map(l => {
          const on = lang === l.id;
          return (
            <Pressable key={l.id} onPress={() => setLang(l.id)} style={[styles.lang, on && styles.langOn]} accessibilityRole="radio" accessibilityState={{ checked: on }}>
              <Text style={{ fontSize: 15, fontWeight: '600', color: on ? '#fff' : C.fg }}>{l.name}</Text>
            </Pressable>
          );
        })}
      </View>

      {isMate && (
        <View nativeID="spoken" style={{ gap: 8 }}>
          <T v="sec">{st('myTitle')}</T>
          <T v="xs">{st('myHint')}</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, opacity: saving ? 0.6 : 1 }} pointerEvents={saving ? 'none' : 'auto'}>
            {SPOKEN.map(l => <Chip key={l} label={SPOKEN_NATIVE[l]} on={myLangs.includes(l)} onPress={() => toggleSpoken(l)} />)}
          </View>
        </View>
      )}

      {/* 이메일 알림: 안 읽은 채팅 메시지(모두) + 새 의뢰(Mate, 일감 찾기 > 알림 위치와 같은 설정) */}
      {(profile?.chatEmail !== undefined || (isMate && profile?.jobEmail !== undefined)) && (
        <View style={{ gap: 8 }}>
          <T v="sec">{t('me.alerts')}</T>
          {profile?.chatEmail !== undefined && (
            <Card style={{ gap: 4 }}>
              <Checkbox checked={!!profile.chatEmail} label={t('me.chatEmail')}
                onChange={async on => { if (await setChatEmail(on)) showToast(t(on ? 'alertArea.emailOn' : 'alertArea.emailOff')); }} />
              <T v="xs">{t('me.chatEmailHint')}</T>
            </Card>
          )}
          {isMate && profile?.jobEmail !== undefined && (
            <Card style={{ gap: 4 }}>
              <Checkbox checked={!!profile.jobEmail} label={t('alertArea.email')}
                onChange={async on => { if (await setJobEmail(on)) showToast(t(on ? 'alertArea.emailOn' : 'alertArea.emailOff')); }} />
              <T v="xs">{t('alertArea.emailHint')}</T>
            </Card>
          )}
        </View>
      )}

      <T v="sec">{t('me.legal')}</T>
      <Card style={{ paddingVertical: 4, gap: 0 }}>
        {LEGAL_IDS.map((id, i) => (
          <Pressable key={id} onPress={() => router.push(`/legal/${id}`)} accessibilityRole="link"
            style={[styles.link, i > 0 && { borderTopWidth: 1, borderTopColor: C.line }]}>
            <T v="body" style={{ flex: 1 }}>{t(`legal.${id}` as Key)}</T>
            <Icon name={ICONS.chevron} color={C.muted} size={16} />
          </Pressable>
        ))}
        <Pressable onPress={() => router.push('/legal/licenses')} accessibilityRole="link"
          style={[styles.link, { borderTopWidth: 1, borderTopColor: C.line }]}>
          <T v="body" style={{ flex: 1 }}>{t('legal.licenses')}</T>
          <Icon name={ICONS.chevron} color={C.muted} size={16} />
        </Pressable>
      </Card>

      {live && !!profile?.is_admin && (
        <>
          <T v="sec">{t('admin.sec')}</T>
          <Card style={{ paddingVertical: 4, gap: 0 }}>
            <Pressable onPress={() => router.push('/admin-reports')} accessibilityRole="link" style={styles.link}>
              <T v="body" style={{ flex: 1 }}>{t('adminCR.title')}</T>
              <Icon name={ICONS.chevron} color={C.muted} size={16} />
            </Pressable>
            <Pressable onPress={() => router.push('/admin')} accessibilityRole="link" style={[styles.link, { borderTopWidth: 1, borderTopColor: C.line }]}>
              <T v="body" style={{ flex: 1 }}>{t('admin.title')}</T>
              <Icon name={ICONS.chevron} color={C.muted} size={16} />
            </Pressable>
            <Pressable onPress={() => router.push('/admin-disputes')} accessibilityRole="link" style={[styles.link, { borderTopWidth: 1, borderTopColor: C.line }]}>
              <T v="body" style={{ flex: 1 }}>{t('adminD.title')}</T>
              <Icon name={ICONS.chevron} color={C.muted} size={16} />
            </Pressable>
            <Pressable onPress={() => router.push('/admin-open-jobs')} accessibilityRole="link" style={[styles.link, { borderTopWidth: 1, borderTopColor: C.line }]}>
              <T v="body" style={{ flex: 1 }}>{t('adminO.menu')}</T>
              <Icon name={ICONS.chevron} color={C.muted} size={16} />
            </Pressable>
            <Pressable onPress={() => router.push('/admin-cancels')} accessibilityRole="link" style={[styles.link, { borderTopWidth: 1, borderTopColor: C.line }]}>
              <T v="body" style={{ flex: 1 }}>{t('adminC.menu')}</T>
              <Icon name={ICONS.chevron} color={C.muted} size={16} />
            </Pressable>
            <Pressable onPress={() => router.push('/admin-refusals')} accessibilityRole="link" style={[styles.link, { borderTopWidth: 1, borderTopColor: C.line }]}>
              <T v="body" style={{ flex: 1 }}>{t('adminR.title')}</T>
              <Icon name={ICONS.chevron} color={C.muted} size={16} />
            </Pressable>
          </Card>
        </>
      )}
      {live && !!profile?.suspended && <T v="small" style={{ color: C.red }}>{t('chat.suspended')}</T>}

      {live && !!session && <Button kind="ghost" label={t('auth.signOut')} onPress={signOut} />}
      {live && !!session && !askDelete && <Button kind="danger" small label={t('del.btn')} onPress={() => setAskDelete(true)} />}
      {live && !!session && askDelete && (
        <Card style={{ gap: 10, borderColor: C.red, borderWidth: 1 }}>
          <T v="title">{t('del.title')}</T>
          <T v="small">{t('del.body')}</T>
          <Button kind="danger" label={t('del.confirm')} disabled={deleting} onPress={doDelete} />
          <Button kind="ghost" label={t('del.cancel')} disabled={deleting} onPress={() => setAskDelete(false)} />
        </Card>
      )}
      <T v="xs" style={{ textAlign: 'center' }}>{t('me.version', { v: Constants.expoConfig?.version ?? '1.0.0' })}</T>
    </Screen>
  );
}

const styles = StyleSheet.create({
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' },
  initials: { color: '#fff', fontFamily: F.display, fontSize: 20 },
  langs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  lang: { flexGrow: 1, flexBasis: '30%', borderWidth: 1.5, borderColor: C.line, backgroundColor: C.surface, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  langOn: { backgroundColor: C.primary, borderColor: C.primary },
  link: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14 },
});
