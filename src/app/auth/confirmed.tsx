// 가입 확인 메일의 링크를 누르면 열리는 화면 (로그인 없이 열람)
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Field } from '@/components/form';
import { Text } from '@/components/text';
import { Button, Icon, ICONS, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { confirmRedirectUrl, readConfirmResult, type ConfirmResult } from '@/lib/auth-redirect';
import { LANGS } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import type { EmailOtpType } from '@supabase/supabase-js';

export default function EmailConfirmed() {
  const insets = useSafeAreaInsets();
  const { t, lang, setLang, session } = useStore();
  const nativeUrl = Linking.useURL();
  // 웹은 화면이 열릴 때의 주소(#access_token=... 또는 #error=...)를 붙잡아 둡니다.
  const [webUrl] = useState(() => (Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.href : null));
  const fromUrl = useMemo(() => readConfirmResult(webUrl ?? nativeUrl), [webUrl, nativeUrl]);
  // 버튼을 눌러 인증한 결과가 있으면 그걸 우선 보여 줍니다.
  const [verified, setVerified] = useState<ConfirmResult | null>(null);
  const result = verified ?? fromUrl;
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const validEmail = /^\S+@\S+\.\S+$/.test(email.trim());

  // 확인 링크로 받은 로그인 정보는 쓰지 않고, 주소창에서도 지웁니다. 사용자는 로그인 화면에서 직접 로그인해요.
  function goSignIn() {
    if (Platform.OS === 'web' && typeof window !== 'undefined') window.history.replaceState(null, '', '/');
    router.replace('/');
  }

  // 메일 보안 검사기는 링크를 열기만 하고 버튼은 누르지 않으므로, 인증 코드는 사용자가 누를 때 씁니다.
  // 성공하면 바로 로그인된 상태가 돼요.
  async function confirm() {
    if (!supabase || fromUrl.ok !== 'pending') return;
    setBusy(true); setErr(null);
    const { error } = await supabase.auth.verifyOtp({ token_hash: fromUrl.tokenHash, type: fromUrl.type as EmailOtpType });
    setBusy(false);
    if (error) setVerified({ ok: false, code: (error as { code?: string }).code || 'verify_failed', message: error.message });
    else setVerified({ ok: true });
  }

  async function resend() {
    if (!supabase) return;
    setBusy(true); setErr(null);
    const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim(), options: { emailRedirectTo: confirmRedirectUrl() } });
    setBusy(false);
    if (error) setErr(error.message); else setSent(true);
  }

  const expired = !result.ok && /expired|invalid/i.test(result.code + result.message);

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
      <View style={{ backgroundColor: C.surface, borderRadius: 16, padding: 24, gap: 14, borderWidth: 1, borderColor: C.line, alignItems: 'stretch', maxWidth: 480, width: '100%', alignSelf: 'center' }}>
        {result.ok === 'pending' ? (
          <>
            <T v="h2" style={{ textAlign: 'center' }}>{t('confirm.pendingTitle')}</T>
            <T v="muted" style={{ textAlign: 'center' }}>{t('confirm.pendingBody')}</T>
            <Button label={t('confirm.pendingBtn')} disabled={busy} onPress={confirm} />
            {busy && <ActivityIndicator color={C.primary} />}
          </>
        ) : result.ok ? (
          <>
            <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' }}>
              <Icon name={ICONS.check} color="#fff" size={34} />
            </View>
            <T v="h2" style={{ textAlign: 'center' }}>{t('confirm.okTitle')}</T>
            <T v="muted" style={{ textAlign: 'center' }}>{t(session ? 'confirm.okBodySignedIn' : 'confirm.okBody')}</T>
            <Button label={t(session ? 'confirm.toApp' : 'auth.signIn')} onPress={goSignIn} />
          </>
        ) : (
          <>
            {/* 만료/이미 사용된 링크: 메일 보안 검사기가 먼저 열어서 인증이 이미 끝난 경우가 대부분 → 로그인을 먼저 권함 */}
            <T v="h2">{t(expired ? 'confirm.usedTitle' : 'confirm.errTitle')}</T>
            <T v="muted">{t(expired ? 'confirm.errExpired' : 'confirm.errBody')}</T>
            {expired && <Button label={t('auth.signIn')} onPress={goSignIn} />}
            {expired && <T v="small" style={{ marginTop: 6 }}>{t('confirm.cantSignIn')}</T>}
            {!expired && !!result.message && <T v="xs">{result.message}</T>}
            {sent ? (
              <T v="small" style={{ color: C.green }}>{t('confirm.sent', { email: email.trim() })}</T>
            ) : (
              <>
                <Field label={t('auth.email')} value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address"
                  onSubmitEditing={() => validEmail && !busy && resend()} />
                <Button kind={expired ? 'ghost' : 'primary'} label={t('confirm.resend')} disabled={!validEmail || busy} onPress={resend} />
              </>
            )}
            {busy && <ActivityIndicator color={C.primary} />}
            {!!err && <T v="small" style={{ color: C.red }}>{err}</T>}
            {!expired && <Button kind="ghost" label={t('confirm.backToSignIn')} onPress={goSignIn} />}
          </>
        )}
      </View>
    </ScrollView>
  );
}
