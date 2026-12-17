// 비밀번호 재설정 메일의 링크를 누르면 열리는 화면 (로그인 없이 열람)
// 새 비밀번호를 두 번 입력하고 저장하면 바로 로그인돼요.
import * as Linking from 'expo-linking';
import { StatusBar } from 'expo-status-bar';
import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Field, PasswordField } from '@/components/form';
import { Text } from '@/components/text';
import { Button, Icon, ICONS, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { goHome, isExpiredError, looksLikeEmail, readAuthLink, resetRedirectUrl } from '@/lib/auth-redirect';
import { LANGS } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';

export default function ResetPassword() {
  const insets = useSafeAreaInsets();
  const { t, lang, setLang, session } = useStore();
  const nativeUrl = Linking.useURL();
  const [webUrl] = useState(() => (Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.href : null));
  const link = useMemo(() => readAuthLink(webUrl ?? nativeUrl), [webUrl, nativeUrl]);
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [linkErr, setLinkErr] = useState(link.error ?? null);
  const [done, setDone] = useState(false);
  const verified = useRef(false); // 링크 코드는 한 번만 쓸 수 있어서, 저장이 실패해도 다시 쓰지 않아요
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);

  const mismatch = pw2.length > 0 && pw !== pw2;
  const valid = pw.length >= 8 && pw === pw2;
  const hasLink = !!(link.tokenHash || (link.accessToken && link.refreshToken));

  // 메일 보안 검사기가 링크를 미리 열어도 코드가 사라지지 않도록, 저장 버튼을 누를 때 코드를 써요.
  async function save() {
    if (!supabase) return;
    setBusy(true); setErr(null);
    if (!verified.current && !session) {
      if (link.tokenHash) {
        const { error } = await supabase.auth.verifyOtp({ token_hash: link.tokenHash, type: 'recovery' });
        if (error) { setBusy(false); setLinkErr({ code: (error as { code?: string }).code || 'verify_failed', message: error.message }); return; }
      } else if (link.accessToken && link.refreshToken) {
        const { error } = await supabase.auth.setSession({ access_token: link.accessToken, refresh_token: link.refreshToken });
        if (error) { setBusy(false); setLinkErr({ code: 'session_failed', message: error.message }); return; }
      } else {
        setBusy(false); setLinkErr({ code: 'no_link', message: '' }); return;
      }
      verified.current = true;
    }
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) { setErr(error.message); return; }
    setDone(true);
  }

  async function resend() {
    if (!supabase) return;
    setBusy(true); setErr(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: resetRedirectUrl() });
    setBusy(false);
    if (error) setErr(error.message); else setSent(true);
  }

  const expired = isExpiredError(linkErr ?? undefined);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24, paddingTop: insets.top + 16, gap: 18 }}
      keyboardShouldPersistTaps="handled">
      <StatusBar style="dark" />
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 4 }}>
        {LANGS.map(l => (
          <Pressable key={l.id} onPress={() => setLang(l.id)} style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, backgroundColor: lang === l.id ? C.primary : 'transparent' }}>
            <Text style={{ color: lang === l.id ? '#fff' : C.muted, fontSize: 12, fontWeight: '600' }}>{l.label}</Text>
          </Pressable>
        ))}
      </View>
      <View style={{ backgroundColor: C.surface, borderRadius: 16, padding: 24, gap: 14, borderWidth: 1, borderColor: C.line, maxWidth: 480, width: '100%', alignSelf: 'center' }}>
        {done ? (
          <>
            <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' }}>
              <Icon name={ICONS.check} color="#fff" size={34} />
            </View>
            <T v="h2" style={{ textAlign: 'center' }}>{t('reset.savedTitle')}</T>
            <T v="muted" style={{ textAlign: 'center' }}>{t('reset.saved')}</T>
            <Button label={t('confirm.toApp')} onPress={goHome} />
            <T v="xs" style={{ textAlign: 'center' }}>{t('reset.savedApp')}</T>
          </>
        ) : linkErr || (!hasLink && !session) ? (
          <>
            <T v="h2">{t(expired ? 'reset.expiredTitle' : 'reset.errTitle')}</T>
            <T v="muted">{t('reset.errBody')}</T>
            {!!linkErr?.message && !expired && <T v="xs">{linkErr.message}</T>}
            {sent ? (
              <T v="small" style={{ color: C.green }}>{t('reset.sent', { email: email.trim() })}</T>
            ) : (
              <>
                <Field label={t('auth.email')} value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address"
                  onSubmitEditing={() => looksLikeEmail(email) && !busy && resend()} />
                <Button label={t('reset.send')} disabled={!looksLikeEmail(email) || busy} onPress={resend} />
              </>
            )}
            {busy && <ActivityIndicator color={C.primary} />}
            {!!err && <T v="small" style={{ color: C.red }}>{err}</T>}
            <Button kind="ghost" label={t('confirm.backToSignIn')} onPress={goHome} />
          </>
        ) : (
          <>
            <T v="h2">{t('reset.newTitle')}</T>
            <T v="muted">{t('reset.newBody')}</T>
            <PasswordField label={t('auth.newPassword')} value={pw} onChangeText={setPw} autoComplete="new-password" />
            <PasswordField label={t('auth.password2')} value={pw2} onChangeText={setPw2} autoComplete="new-password"
              error={mismatch ? t('auth.pwMismatch') : null} onSubmitEditing={() => valid && !busy && save()} />
            <Button label={t('reset.save')} disabled={!valid || busy} onPress={save} />
            {busy && <ActivityIndicator color={C.primary} />}
            {!!err && <T v="small" style={{ color: C.red }}>{err}</T>}
          </>
        )}
      </View>
    </ScrollView>
  );
}
