// 이메일 + 비밀번호 로그인/가입 (실서비스 모드에서만 표시)
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { C } from '@/constants/theme';
import { LANGS } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';

import { Field } from './form';
import { Button, T } from './ui';

export function SignIn() {
  const insets = useSafeAreaInsets();
  const { t, lang, setLang, showToast } = useStore();
  const [up, setUp] = useState(false); // true: 계정 만들기, false: 로그인
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const valid = /^\S+@\S+\.\S+$/.test(email.trim()) && password.length >= 8 && (!up || name.trim().length > 0);

  async function submit() {
    setBusy(true); setErr(null); setNotice(null);
    const creds = { email: email.trim(), password };
    if (up) {
      const { data, error } = await supabase!.auth.signUp({ ...creds, options: { data: { full_name: name.trim() } } });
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

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.navy }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24, paddingTop: insets.top + 24, gap: 18 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 22 }}>Inspecmate</Text>
          <View style={{ flexDirection: 'row', gap: 4 }}>
            {LANGS.map(l => (
              <Pressable key={l.id} onPress={() => setLang(l.id)} style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, backgroundColor: lang === l.id ? '#fff' : 'transparent' }}>
                <Text style={{ color: lang === l.id ? C.navy : C.navyMuted, fontSize: 12, fontWeight: '600' }}>{l.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
        <View style={{ backgroundColor: C.surface, borderRadius: 16, padding: 20, gap: 14 }}>
          <T v="h2">{t(up ? 'auth.titleUp' : 'auth.title')}</T>
          <T v="muted">{t(up ? 'auth.bodyUp' : 'auth.body')}</T>
          {!!notice && <T v="small" style={{ color: C.green }}>{notice}</T>}
          {up && <Field label={t('auth.name')} value={name} onChangeText={setName} autoComplete="name" />}
          <Field label={t('auth.email')} value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" />
          <Field label={t('auth.password')} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none"
            autoComplete={up ? 'new-password' : 'current-password'} onSubmitEditing={() => valid && !busy && submit()} />
          <Button label={t(up ? 'auth.signUp' : 'auth.signIn')} disabled={!valid || busy} onPress={submit} />
          <Button kind="ghost" label={t(up ? 'auth.toSignIn' : 'auth.toSignUp')} onPress={() => { setUp(!up); setErr(null); }} />
          {busy && <ActivityIndicator color={C.primary} />}
          {!!err && <T v="small" style={{ color: C.red }}>{err}</T>}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
