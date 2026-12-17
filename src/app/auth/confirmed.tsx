// 가입 확인 메일의 링크를 누르면 열리는 화면 (로그인 없이 열람)
// 링크를 열면 바로 인증하고 로그인까지 한 뒤 앱 홈으로 들어가요.
import * as Linking from 'expo-linking';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Field } from '@/components/form';
import { Text } from '@/components/text';
import { Button, Icon, ICONS, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { confirmRedirectUrl, goHome, isExpiredError, looksLikeEmail, readAuthLink } from '@/lib/auth-redirect';
import { LANGS } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import type { EmailOtpType } from '@supabase/supabase-js';

type State = { s: 'working' } | { s: 'ok' } | { s: 'error'; code: string; message: string };

export default function EmailConfirmed() {
  const insets = useSafeAreaInsets();
  const { t, lang, setLang, session, authReady, showToast } = useStore();
  const nativeUrl = Linking.useURL();
  // 웹은 화면이 열릴 때의 주소(?token_hash=... 또는 #access_token=...)를 붙잡아 둡니다.
  const [webUrl] = useState(() => (Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.href : null));
  const link = useMemo(() => readAuthLink(webUrl ?? nativeUrl), [webUrl, nativeUrl]);
  const [state, setState] = useState<State>({ s: 'working' });
  const started = useRef(false);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // 화면이 열리면 바로 인증 → 성공하면 로그인된 상태가 돼요.
  useEffect(() => {
    if (!authReady || started.current) return;
    if (Platform.OS !== 'web' && !nativeUrl) return; // 앱 주소를 아직 못 받음
    started.current = true;
    (async () => {
      if (link.error) { setState({ s: 'error', ...link.error }); return; }
      if (!supabase) { setState({ s: 'ok' }); return; }
      if (link.tokenHash) {
        // type=signup 은 예전 이름이라 email 로 바꿔서 확인해요.
        const type = (!link.type || link.type === 'signup' ? 'email' : link.type) as EmailOtpType;
        const { error } = await supabase.auth.verifyOtp({ token_hash: link.tokenHash, type });
        if (error) setState({ s: 'error', code: (error as { code?: string }).code || 'verify_failed', message: error.message });
        else setState({ s: 'ok' });
        return;
      }
      if (link.accessToken && link.refreshToken) {
        // Supabase 기본 메일 템플릿: 인증은 이미 끝났고 로그인 정보가 주소에 담겨 와요.
        const { error } = await supabase.auth.setSession({ access_token: link.accessToken, refresh_token: link.refreshToken });
        setState(error ? { s: 'error', code: 'session_failed', message: error.message } : { s: 'ok' });
        return;
      }
      setState({ s: 'ok' });
    })();
  }, [authReady, link, nativeUrl]);

  // 인증 완료를 잠깐 보여 준 뒤 바로 홈으로 들어가요. (휴대폰 앱에서 가입했다면 앱도 자동으로 로그인돼요)
  const autoGo = state.s === 'ok' && !!session;
  useEffect(() => {
    if (!autoGo) return;
    const id = setTimeout(() => { showToast(t('confirm.welcome')); goHome(); }, 3500);
    return () => clearTimeout(id);
  }, [autoGo, showToast, t]);

  async function resend() {
    if (!supabase) return;
    setBusy(true); setErr(null);
    const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim(), options: { emailRedirectTo: confirmRedirectUrl() } });
    setBusy(false);
    if (error) setErr(error.message); else setSent(true);
  }

  const expired = state.s === 'error' && isExpiredError(state);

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
        {state.s === 'working' ? (
          <>
            <T v="h2" style={{ textAlign: 'center' }}>{t('confirm.working')}</T>
            <ActivityIndicator color={C.primary} />
          </>
        ) : state.s === 'ok' ? (
          <>
            <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' }}>
              <Icon name={ICONS.check} color="#fff" size={34} />
            </View>
            <T v="h2" style={{ textAlign: 'center' }}>{t('confirm.okTitle')}</T>
            {session ? (
              <>
                <T v="muted" style={{ textAlign: 'center' }}>{t('confirm.okBodyGoing')}</T>
                <Button label={t('confirm.toApp')} onPress={() => { showToast(t('confirm.welcome')); goHome(); }} />
                <T v="xs" style={{ textAlign: 'center' }}>{t('confirm.okBodyApp')}</T>
              </>
            ) : (
              <>
                <T v="muted" style={{ textAlign: 'center' }}>{t('confirm.okBody')}</T>
                <Button label={t('auth.signIn')} onPress={goHome} />
              </>
            )}
          </>
        ) : (
          <>
            {/* 만료/이미 사용된 링크: 메일 보안 검사기가 먼저 열어서 인증이 이미 끝난 경우가 대부분 → 로그인을 먼저 권함 */}
            <T v="h2">{t(expired ? 'confirm.usedTitle' : 'confirm.errTitle')}</T>
            <T v="muted">{t(expired ? 'confirm.errExpired' : 'confirm.errBody')}</T>
            {expired && <Button label={t('auth.signIn')} onPress={goHome} />}
            {expired && <T v="small" style={{ marginTop: 6 }}>{t('confirm.cantSignIn')}</T>}
            {!expired && !!state.message && <T v="xs">{state.message}</T>}
            {sent ? (
              <T v="small" style={{ color: C.green }}>{t('confirm.sent', { email: email.trim() })}</T>
            ) : (
              <>
                <Field label={t('auth.email')} value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address"
                  onSubmitEditing={() => looksLikeEmail(email) && !busy && resend()} />
                <Button kind={expired ? 'ghost' : 'primary'} label={t('confirm.resend')} disabled={!looksLikeEmail(email) || busy} onPress={resend} />
              </>
            )}
            {busy && <ActivityIndicator color={C.primary} />}
            {!!err && <T v="small" style={{ color: C.red }}>{err}</T>}
            {!expired && <Button kind="ghost" label={t('confirm.backToSignIn')} onPress={goHome} />}
          </>
        )}
      </View>
    </ScrollView>
  );
}
