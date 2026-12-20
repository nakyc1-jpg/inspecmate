// 이메일 + 비밀번호 로그인/가입 (실서비스 모드에서만 표시)
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { C } from '@/constants/theme';
import { confirmRedirectUrl, looksLikeCode, looksLikeEmail, resetRedirectUrl } from '@/lib/auth-redirect';
import { LANGS, type Key } from '@/lib/i18n';
import { LEGAL_IDS, LEGAL_VERSION, type LegalId } from '@/lib/legal';
import { useStore, type Role } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { hasWebIntent } from '@/lib/web-intent';

import { Checkbox, Field, PasswordField } from './form';
import { LegalBody } from './legal-view';
import { Button, T } from './ui';
import { Text } from './text';

type Mode = 'in' | 'up' | 'wait' | 'find' | 'reset';

// 가입 때 고르는 역할 그림 (원본 SVG: assets/brand/roles/)
// 한국어가 글자 중간에서 줄바꿈되지 않게 (웹)
const KEEP_WORDS = (Platform.OS === 'web' ? { wordBreak: 'keep-all' } : {}) as object;
const ROLE_IMG = { client: require('@/assets/images/role-client.png'), mate: require('@/assets/images/role-mate.png') };

export function SignIn() {
  const insets = useSafeAreaInsets();
  const { t, lang, setLang, showToast } = useStore();
  // up: 계정 만들기, in: 로그인, wait: 인증 메일 기다리는 중, find: 이메일(아이디) 찾기, reset: 비밀번호 찾기
  const [mode, setModeRaw] = useState<Mode>(hasWebIntent() ? 'up' : 'in'); // 홈페이지에서 의뢰하러 온 사람은 가입부터
  const up = mode === 'up';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [reading, setReading] = useState<LegalId | null>(null); // 가입 전 약관 읽기
  const [found, setFound] = useState<string[] | null>(null); // 이메일 찾기 결과 (가려진 주소)
  const [resetSent, setResetSent] = useState(false);
  const [code, setCode] = useState(''); // 메일 속 숫자 코드 (링크가 안 열릴 때)
  // 가입 때 고르는 이용 방식: 의뢰인 / Mate (홈페이지에서 의뢰하러 온 사람은 의뢰인)
  const [role, setRole] = useState<Role | null>(hasWebIntent() ? 'client' : null);
  const mismatch = up && password2.length > 0 && password !== password2;
  const valid = looksLikeEmail(email) && password.length >= 8 && (!up || (!!role && name.trim().length > 0 && agreed && password === password2));

  function setMode(m: Mode) { setModeRaw(m); setErr(null); setNotice(null); setFound(null); setResetSent(false); setCode(''); setPassword2(''); }

  async function submit() {
    setBusy(true); setErr(null); setNotice(null);
    const creds = { email: email.trim(), password };
    if (up) {
      const { data, error } = await supabase!.auth.signUp({ ...creds, options: { emailRedirectTo: confirmRedirectUrl(), data: { roles: [role], full_name: name.trim(), terms_version: LEGAL_VERSION, terms_accepted_at: new Date().toISOString() } } });
      if (error) setErr(error.message);
      // 이메일 확인이 켜져 있으면 세션 없이 돌아옴 → 인증 기다리기 화면 (인증하면 자동 로그인)
      else if (!data.session) setModeRaw('wait');
      else showToast(t('auth.signedIn'));
    } else {
      const { error } = await supabase!.auth.signInWithPassword(creds);
      if (!error) showToast(t('auth.signedIn'));
      else if ((error as { code?: string }).code === 'email_not_confirmed' || /not confirmed/i.test(error.message)) setModeRaw('wait');
      else if (/invalid login credentials/i.test(error.message)) setErr(t('auth.wrongPw'));
      else setErr(error.message);
    }
    setBusy(false);
  }

  // 인증 기다리는 중: 다른 기기·브라우저에서 메일 링크를 눌러 인증하면, 이 화면으로 돌아왔을 때 자동으로 로그인해요.
  const trying = useRef(false);
  const tryAutoSignIn = useCallback(async () => {
    if (trying.current || !supabase) return;
    trying.current = true;
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    trying.current = false;
    if (!error) showToast(t('confirm.welcome'));
  }, [email, password, showToast, t]);
  useEffect(() => {
    if (mode !== 'wait' || !password) return;
    const id = setInterval(tryAutoSignIn, 15000);
    let off: () => void;
    if (Platform.OS === 'web') {
      const onFocus = () => { if (document.visibilityState === 'visible') tryAutoSignIn(); };
      window.addEventListener('focus', onFocus);
      document.addEventListener('visibilitychange', onFocus);
      off = () => { window.removeEventListener('focus', onFocus); document.removeEventListener('visibilitychange', onFocus); };
    } else {
      const sub = AppState.addEventListener('change', st => { if (st === 'active') tryAutoSignIn(); });
      off = () => sub.remove();
    }
    return () => { clearInterval(id); off(); };
  }, [mode, password, tryAutoSignIn]);

  async function resendConfirm() {
    setBusy(true); setErr(null); setNotice(null);
    const { error } = await supabase!.auth.resend({ type: 'signup', email: email.trim(), options: { emailRedirectTo: confirmRedirectUrl() } });
    setBusy(false);
    if (error) setErr(error.message); else setNotice(t('confirm.sent', { email: email.trim() }));
  }

  async function checkNow() {
    setBusy(true); setErr(null); setNotice(null);
    const { error } = await supabase!.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (!error) showToast(t('confirm.welcome'));
    else if ((error as { code?: string }).code === 'email_not_confirmed' || /not confirmed/i.test(error.message)) setNotice(t('auth.notYet'));
    else setErr(error.message);
  }

  // 링크 대신 메일의 숫자 코드로 인증 → 바로 로그인
  async function confirmWithCode() {
    setBusy(true); setErr(null); setNotice(null);
    const { error } = await supabase!.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
    setBusy(false);
    if (error) setErr(t('auth.codeWrong')); else showToast(t('confirm.welcome'));
  }

  // 비밀번호 찾기: 메일의 숫자 코드 + 새 비밀번호 → 바로 로그인
  async function resetWithCode() {
    setBusy(true); setErr(null);
    const { error } = await supabase!.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'recovery' });
    if (error) { setBusy(false); setErr(t('auth.codeWrong')); return; }
    const { error: uErr } = await supabase!.auth.updateUser({ password });
    setBusy(false);
    if (uErr) setErr(uErr.message); else showToast(t('reset.saved'));
  }

  async function findEmail() {
    setBusy(true); setErr(null); setFound(null);
    const { data, error } = await supabase!.rpc('find_email_hint', { p_name: name.trim() });
    setBusy(false);
    if (error) setErr(error.message); else setFound((data as string[] | null) ?? []);
  }

  async function sendReset() {
    setBusy(true); setErr(null);
    const { error } = await supabase!.auth.resetPasswordForEmail(email.trim(), { redirectTo: resetRedirectUrl() });
    setBusy(false);
    if (error) setErr(error.message); else { setResetSent(true); setPassword(''); setPassword2(''); }
  }

  if (reading) {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 18, paddingTop: insets.top + 18, gap: 14, paddingBottom: 40 }}>
        <Button kind="ghost" label={t('back.list')} onPress={() => setReading(null)} />
        <LegalBody id={reading} />
        <Button label={t('back.list')} onPress={() => setReading(null)} />
      </ScrollView>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24, paddingTop: insets.top + 16, gap: 18 }} keyboardShouldPersistTaps="handled">
        <StatusBar style="dark" />
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 4 }}>
          {LANGS.map(l => (
            <Pressable key={l.id} onPress={() => setLang(l.id)} style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, backgroundColor: lang === l.id ? C.primary : 'transparent' }}>
              <Text style={{ color: lang === l.id ? '#fff' : C.muted, fontSize: 12, fontWeight: '600' }}>{l.label}</Text>
            </Pressable>
          ))}
        </View>
        {/* 세로형 로고 (밝은 바탕용). 원본: assets/brand/inspecto/logo-stacked.svg */}
        <Image source={require('@/assets/images/logo-stacked.png')} style={{ width: 288, height: 180, alignSelf: 'center' }} contentFit="contain"
          accessibilityLabel="Inspecto, rental inspections" />
        <View style={{ backgroundColor: C.surface, borderRadius: 16, padding: 20, gap: 14, borderWidth: 1, borderColor: C.line }}>
          {mode === 'wait' ? (
            <>
              <T v="h2">{t('auth.waitTitle')}</T>
              <T v="muted">{t('auth.checkEmail', { email: email.trim() })}</T>
              <T v="small">{t('auth.waitAuto')}</T>
              {!!notice && <T v="small" style={{ color: C.green }}>{notice}</T>}
              <Button label={t('auth.checkNow')} disabled={busy || !password} onPress={checkNow} />
              <T v="small" style={{ marginTop: 4 }}>{t('auth.codeHint')}</T>
              <Field label={t('auth.codeLabel')} value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" maxLength={10}
                onSubmitEditing={() => looksLikeCode(code) && !busy && confirmWithCode()} />
              <Button kind="ghost" label={t('auth.codeBtn')} disabled={!looksLikeCode(code) || busy} onPress={confirmWithCode} />
              <Button kind="ghost" label={t('confirm.resend')} disabled={busy} onPress={resendConfirm} />
              <Button kind="ghost" label={t('auth.toSignIn')} onPress={() => setMode('in')} />
            </>
          ) : mode === 'find' ? (
            <>
              <T v="h2">{t('auth.findTitle')}</T>
              <T v="muted">{t('auth.findBody')}</T>
              <Field label={t('auth.name')} value={name} onChangeText={setName} autoComplete="name"
                onSubmitEditing={() => name.trim().length >= 2 && !busy && findEmail()} />
              <Button label={t('auth.findBtn')} disabled={name.trim().length < 2 || busy} onPress={findEmail} />
              {found && (found.length ? (
                <View style={{ backgroundColor: C.tint, borderRadius: 10, padding: 12, gap: 6 }}>
                  <T v="small">{t('auth.foundBody')}</T>
                  {found.map(e => <Text key={e} style={{ fontSize: 16, fontWeight: '700', color: C.fg }}>{e}</Text>)}
                </View>
              ) : <T v="small" style={{ color: C.red }}>{t('auth.foundNone')}</T>)}
              <Button kind="ghost" label={t('auth.forgotPw')} onPress={() => setMode('reset')} />
              <Button kind="ghost" label={t('confirm.backToSignIn')} onPress={() => setMode('in')} />
            </>
          ) : mode === 'reset' ? (
            <>
              <T v="h2">{t('auth.resetTitle')}</T>
              <T v="muted">{t('auth.resetBody')}</T>
              {resetSent ? (
                <>
                  <T v="small" style={{ color: C.green }}>{t('reset.sent', { email: email.trim() })}</T>
                  <T v="small">{t('auth.resetCodeBody')}</T>
                  <Field label={t('auth.codeLabel')} value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" maxLength={10} />
                  <PasswordField label={t('auth.newPassword')} value={password} onChangeText={setPassword} autoComplete="new-password" />
                  <PasswordField label={t('auth.password2')} value={password2} onChangeText={setPassword2} autoComplete="new-password"
                    error={password2.length > 0 && password !== password2 ? t('auth.pwMismatch') : null} />
                  <Button label={t('reset.save')} disabled={!looksLikeCode(code) || password.length < 8 || password !== password2 || busy} onPress={resetWithCode} />
                </>
              ) : (
                <>
                  <Field label={t('auth.email')} value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address"
                    onSubmitEditing={() => looksLikeEmail(email) && !busy && sendReset()} />
                  <Button label={t('reset.send')} disabled={!looksLikeEmail(email) || busy} onPress={sendReset} />
                </>
              )}
              <Button kind="ghost" label={t('auth.forgotEmail')} onPress={() => setMode('find')} />
              <Button kind="ghost" label={t('confirm.backToSignIn')} onPress={() => setMode('in')} />
            </>
          ) : up && !role ? (
            // 가입 1단계: 의뢰인 / 인스펙터(Mate) 중 고르기 (크몽 가입 화면 참고)
            <>
              <T v="h2" style={{ textAlign: 'center', marginVertical: 6 }}>{t('auth.roleQ')}</T>
              <View style={{ flexDirection: 'row', gap: 10 }} accessibilityRole="radiogroup">
                {(['client', 'mate'] as Role[]).map(r => (
                  <Pressable key={r} onPress={() => setRole(r)} accessibilityRole="radio" accessibilityState={{ checked: false }}
                    style={({ pressed }) => [{ flex: 1, gap: 6, borderWidth: 1, borderColor: pressed ? C.primary : C.line, backgroundColor: pressed ? C.tint : '#FAFAF8', borderRadius: 14, padding: 12, paddingTop: 10 }]}>
                    <Image source={ROLE_IMG[r]} style={{ width: 96, height: 96, alignSelf: 'center' }} contentFit="contain" accessibilityIgnoresInvertColors />
                    <Text style={[{ fontSize: 16, fontWeight: '700', color: C.fg, lineHeight: 22 }, KEEP_WORDS]} lineBreakStrategyIOS="hangul-word">{t(r === 'client' ? 'auth.roleClient' : 'auth.roleMate')}</Text>
                    <Text style={[{ fontSize: 13, color: C.muted, lineHeight: 18 }, KEEP_WORDS]} lineBreakStrategyIOS="hangul-word">{t(r === 'client' ? 'auth.roleClientSub' : 'auth.roleMateSub')}</Text>
                  </Pressable>
                ))}
              </View>
              <View style={{ backgroundColor: C.tint, borderRadius: 10, padding: 12 }}>
                <Text style={[{ textAlign: 'center', color: C.primary, fontSize: 13, fontWeight: '600' }, KEEP_WORDS]} lineBreakStrategyIOS="hangul-word">{t('auth.roleLater')}</Text>
              </View>
              <Button kind="ghost" label={t('auth.toSignIn')} onPress={() => setMode('in')} />
            </>
          ) : (
            <>
              <T v="h2">{t(up ? 'auth.titleUp' : 'auth.title')}</T>
              <T v="muted">{t(up ? 'auth.bodyUp' : 'auth.body')}</T>
              {!!notice && <T v="small" style={{ color: C.green }}>{notice}</T>}
              {up && !!role && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.tint, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 10 }}>
                  <Image source={role === 'client' ? ROLE_IMG.client : ROLE_IMG.mate} style={{ width: 36, height: 36 }} contentFit="contain" />
                  <Text style={{ flex: 1, fontSize: 14, fontWeight: '700', color: C.fg }}>{t(role === 'client' ? 'auth.roleClient' : 'auth.roleMate').replace(/\n/g, ' ')}</Text>
                  <Pressable onPress={() => setRole(null)} accessibilityRole="button" hitSlop={8}>
                    <Text style={{ color: C.primary, fontSize: 13, fontWeight: '600' }}>{t('auth.roleChange')}</Text>
                  </Pressable>
                </View>
              )}
              {up && <Field label={t('auth.name')} value={name} onChangeText={setName} autoComplete="name" />}
              <Field label={t('auth.email')} value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" />
              <PasswordField label={t('auth.password')} value={password} onChangeText={setPassword}
                autoComplete={up ? 'new-password' : 'current-password'} onSubmitEditing={() => !up && valid && !busy && submit()} />
              {up && <PasswordField label={t('auth.password2')} value={password2} onChangeText={setPassword2} autoComplete="new-password"
                error={mismatch ? t('auth.pwMismatch') : null} onSubmitEditing={() => valid && !busy && submit()} />}
              {!up && (
                <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 14 }}>
                  <Pressable onPress={() => setMode('find')} accessibilityRole="link" hitSlop={6}>
                    <Text style={{ color: C.primary, fontSize: 13, fontWeight: '600' }}>{t('auth.forgotEmail')}</Text>
                  </Pressable>
                  <Pressable onPress={() => setMode('reset')} accessibilityRole="link" hitSlop={6}>
                    <Text style={{ color: C.primary, fontSize: 13, fontWeight: '600' }}>{t('auth.forgotPw')}</Text>
                  </Pressable>
                </View>
              )}
              {up && <Checkbox checked={agreed} onChange={setAgreed} label={t('auth.agree')} />}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                <T v="xs">{t('auth.read')}</T>
                {LEGAL_IDS.map(id => (
                  <Pressable key={id} onPress={() => setReading(id)} accessibilityRole="link">
                    <Text style={{ color: C.primary, fontSize: 12, textDecorationLine: 'underline' }}>{t(`legal.${id}` as Key)}</Text>
                  </Pressable>
                ))}
              </View>
              <Button label={t(up ? 'auth.signUp' : 'auth.signIn')} disabled={!valid || busy} onPress={submit} />
              <Button kind="ghost" label={t(up ? 'auth.toSignIn' : 'auth.toSignUp')} onPress={() => setMode(up ? 'in' : 'up')} />
            </>
          )}
          {busy && <ActivityIndicator color={C.primary} />}
          {!!err && <T v="small" style={{ color: C.red }}>{err}</T>}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
