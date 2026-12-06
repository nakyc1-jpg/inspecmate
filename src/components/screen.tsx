import { router } from 'expo-router';
import { useRef, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { C, S } from '@/constants/theme';
import { LANGS } from '@/lib/i18n';
import { useStore, type Mode } from '@/lib/store';

import { ICONS, Icon } from './ui';

/**
 * 모든 화면 공통 틀: 브랜드 헤더 + 의뢰인/Mate 모드 전환 + 스크롤 영역
 * footer: 스크롤 아래에 고정되는 영역 (채팅 입력창). stickToBottom: 내용이 늘면 맨 아래로 스크롤 (채팅)
 */
export function Screen({ children, back, footer, stickToBottom }: { children: ReactNode; back?: string; footer?: ReactNode; stickToBottom?: boolean }) {
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollViewInstance>(null);
  const { mode, setMode, lang, setLang, t, live, session, profile, mates, meId, signOut } = useStore();
  const myName = live ? profile?.full_name ?? '' : mates[meId]?.name ?? '';

  function switchMode(m: Mode) {
    if (m === mode) return;
    setMode(m);
    router.replace(m === 'requester' ? '/' : '/jobs');
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.top, { paddingTop: insets.top + 12 }]}>
        <View style={styles.brandRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Logo />
            <Text style={styles.brand}>Inspecmate</Text>
          </View>
          <View style={styles.lang} accessibilityRole="radiogroup" accessibilityLabel="Language">
            {LANGS.map(l => (
              <Pressable key={l.id} onPress={() => setLang(l.id)} style={[styles.langBtn, lang === l.id && styles.langOn]} accessibilityRole="radio" accessibilityState={{ checked: lang === l.id }}>
                <Text style={[styles.langText, lang === l.id && { color: C.navy }]}>{l.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: -6 }}>
          <Text style={{ color: C.navyMuted, fontSize: 12 }}>
            {mode === 'requester' ? (live ? t('who.requesterName', { name: myName }) : t('who.requester')) : t('who.mate', { name: myName })}
          </Text>
          {live && !!session && (
            <Pressable onPress={signOut} accessibilityRole="button">
              <Text style={{ color: C.navyMuted, fontSize: 12, textDecorationLine: 'underline' }}>{t('auth.signOut')}</Text>
            </Pressable>
          )}
        </View>
        <View style={styles.seg} accessibilityRole="tablist">
          {(['requester', 'mate'] as Mode[]).map(m => (
            <Pressable key={m} onPress={() => switchMode(m)} style={[styles.segBtn, mode === m && styles.segOn]} accessibilityState={{ selected: mode === m }}>
              <Text style={[styles.segText, mode === m && { color: C.fg }]}>{t(m === 'requester' ? 'mode.requester' : 'mode.mate')}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <ScrollView
        ref={scroll}
        contentContainerStyle={{ padding: 18, gap: S.lg, paddingBottom: footer ? 18 : 40 }}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={stickToBottom ? () => scroll.current?.scrollToEnd({ animated: true }) : undefined}>
        {back && (
          <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace(mode === 'requester' ? '/' : '/jobs'))} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Icon name={ICONS.back} color={C.muted} size={16} />
            <Text style={{ color: C.muted, fontWeight: '600' }}>{back}</Text>
          </Pressable>
        )}
        {children}
      </ScrollView>
      {footer && <View style={[styles.footer, { paddingBottom: insets.bottom + 10 }]}>{footer}</View>}
      <Toast />
    </KeyboardAvoidingView>
  );
}

function Toast() {
  const { toast } = useStore();
  if (!toast) return null;
  return (
    <View style={styles.toast} pointerEvents="none" accessibilityLiveRegion="polite">
      <Text style={{ color: '#fff', fontSize: 14 }}>{toast}</Text>
    </View>
  );
}

/** 임시 로고: 집 윤곽 + 체크 */
function Logo() {
  return (
    <View style={{ width: 26, height: 26, borderRadius: 6, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#fff', fontWeight: '800', fontSize: 15 }}>✓</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { backgroundColor: C.navy, paddingHorizontal: 18, paddingBottom: 16, gap: 14 },
  brandRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { color: '#fff', fontWeight: '700', fontSize: 19, letterSpacing: -0.4 },
  seg: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 12, padding: 4, gap: 4 },
  segBtn: { flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: 'center' },
  segOn: { backgroundColor: '#fff' },
  segText: { color: C.navyMuted, fontWeight: '600', fontSize: 14 },
  lang: { flexDirection: 'row', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)', borderRadius: 8, padding: 2, gap: 2 },
  langBtn: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  langOn: { backgroundColor: '#fff' },
  langText: { color: C.navyMuted, fontSize: 12, fontWeight: '600' },
  footer: { borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.surface, paddingHorizontal: 12, paddingTop: 10 },
  toast: { position: 'absolute', alignSelf: 'center', bottom: 24, backgroundColor: C.navy, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, maxWidth: '90%' },
});
