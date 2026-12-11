// 이메일 + 비밀번호 로그인/가입 (실서비스 모드에서만 표시)
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { C } from '@/constants/theme';
import { confirmRedirectUrl } from '@/lib/auth-redirect';
import { LANGS, type Key } from '@/lib/i18n';
import { LEGAL_IDS, LEGAL_VERSION, type LegalId } from '@/lib/legal';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { hasWebIntent } from '@/lib/web-intent';

import { Checkbox, Field } from './form';
import { LegalBody } from './legal-view';
import { Button, T } from './ui';
import { Text } from './text';

export function SignIn() {
  const insets = useSafeAreaInsets();
  const { t, lang, setLang, showToast } = useStore();
  const [up, setUp] = useState(hasWebIntent); // true: 계정 만들기, false: 로그인 (홈페이지에서 의뢰하러 온 사람은 가입부터)
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [reading, setReading] = useState<LegalId | null>(null); // 가입 전 약관 읽기
  const valid = /^\S+@\S+\.\S+$/.test(email.trim()) && password.length >= 8 && (!up || (name.trim().length > 0 && agreed));

  async function submit() {
    setBusy(true); setErr(null); setNotice(null);
    const creds = { email: email.trim(), password };
    if (up) {
      const { data, error } = await supabase!.auth.signUp({ ...creds, options: { emailRedirectTo: confirmRedirectUrl(), data: { full_name: name.trim(), terms_version: LEGAL_VERSION, terms_accepted_at: new Date().toISOString() } } });
      if (error) setErr(error.message);
      // 이메일 확인이 켜져 있으면 세션 없이 돌아옴 → 확인 메일 안내
      else if (!data.session) { setNotice(t('auth.checkEmail', { email: creds.email })); setUp(false); }
      else showToast(t('auth.signedIn'));
    } else {
      const { error } = await supabase!.auth.signInWithPassword(creds);
      if (error) setErr(error.message); else showToast(t('auth.signedIn'));
    }
    setBusy(false);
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
          <T v="h2">{t(up ? 'auth.titleUp' : 'auth.title')}</T>
          <T v="muted">{t(up ? 'auth.bodyUp' : 'auth.body')}</T>
          {!!notice && <T v="small" style={{ color: C.green }}>{notice}</T>}
          {up && <Field label={t('auth.name')} value={name} onChangeText={setName} autoComplete="name" />}
          <Field label={t('auth.email')} value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" />
          <Field label={t('auth.password')} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none"
            autoComplete={up ? 'new-password' : 'current-password'} onSubmitEditing={() => valid && !busy && submit()} />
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
          <Button kind="ghost" label={t(up ? 'auth.toSignIn' : 'auth.toSignUp')} onPress={() => { setUp(!up); setErr(null); }} />
          {busy && <ActivityIndicator color={C.primary} />}
          {!!err && <T v="small" style={{ color: C.red }}>{err}</T>}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
