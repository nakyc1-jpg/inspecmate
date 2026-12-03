// 이메일 코드 로그인 (실서비스 모드에서만 표시). 처음 로그인하면 계정이 자동으로 만들어집니다.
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
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const validEmail = /^\S+@\S+\.\S+$/.test(email.trim());

  async function send() {
    setBusy(true); setErr(null);
    const { error } = await supabase!.auth.signInWithOtp({
      email: email.trim(),
      options: { shouldCreateUser: true, data: name.trim() ? { full_name: name.trim() } : undefined },
    });
    setBusy(false);
    if (error) setErr(error.message); else setSent(true);
  }

  async function verify() {
    setBusy(true); setErr(null);
    const { error } = await supabase!.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
    setBusy(false);
    if (error) setErr(error.message);
    else showToast(t('auth.signedIn'));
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
          <T v="h2">{t('auth.title')}</T>
          {!sent ? (
            <>
              <T v="muted">{t('auth.body')}</T>
              <Field label={t('auth.name')} value={name} onChangeText={setName} autoComplete="name" />
              <Field label={t('auth.email')} value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" />
              <Button label={t('auth.send')} disabled={!validEmail || busy} onPress={send} />
            </>
          ) : (
            <>
              <T v="muted">{t('auth.sent', { email: email.trim() })}</T>
              <Field label={t('auth.code')} value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" maxLength={10} />
              <Button label={t('auth.verify')} disabled={code.trim().length < 6 || busy} onPress={verify} />
              <Button kind="ghost" label={t('auth.change')} onPress={() => { setSent(false); setCode(''); }} />
            </>
          )}
          {busy && <ActivityIndicator color={C.primary} />}
          {!!err && <T v="small" style={{ color: C.red }}>{err}</T>}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
