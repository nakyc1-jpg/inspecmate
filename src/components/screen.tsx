import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useRef, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { C, S } from '@/constants/theme';
import { useStore, type Mode } from '@/lib/store';

import { ICONS, Icon } from './ui';
import { Text } from './text';

/**
 * 모든 화면 공통 틀: 브랜드 헤더 + 의뢰인/Mate 모드 전환 + 스크롤 영역
 * footer: 스크롤 아래에 고정되는 영역 (채팅 입력창). stickToBottom: 내용이 늘면 맨 아래로 스크롤 (채팅)
 */
export function Screen({ children, back, footer, stickToBottom }: { children: ReactNode; back?: string; footer?: ReactNode; stickToBottom?: boolean }) {
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollViewInstance>(null);
  const { mode, setMode, t } = useStore();

  function switchMode(m: Mode) {
    if (m === mode) return;
    setMode(m);
    router.replace(m === 'requester' ? '/' : '/jobs');
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.top, { paddingTop: insets.top + 12 }]}>
        <View style={styles.brandRow}>
          <Logo />
          <Pressable onPress={() => router.push('/me')} style={({ pressed }) => [styles.me, pressed && { backgroundColor: 'rgba(255,255,255,0.16)' }]}
            accessibilityRole="button" accessibilityLabel={t('me.open')} hitSlop={8}>
            <Icon name={ICONS.person} color="#fff" size={24} />
          </Pressable>
        </View>
        <View style={styles.seg} accessibilityRole="tablist">
          {(['requester', 'mate'] as Mode[]).map(m => (
            <Pressable key={m} onPress={() => switchMode(m)} style={[styles.segBtn, mode === m && styles.segOn]} accessibilityRole="tab" accessibilityState={{ selected: mode === m }}>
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

/** 가로형 로고 (어두운 바탕용, 작은 크기라 줄 5개 버전). 원본: assets/brand/inspecto/logo-horizontal-dark-small.svg */
function Logo() {
  return (
    <Image source={require('@/assets/images/logo-horizontal-dark.png')} style={{ width: 147, height: 38 }} contentFit="contain" accessibilityLabel="Inspecto" />
  );
}

const styles = StyleSheet.create({
  top: { backgroundColor: C.navy, paddingHorizontal: 18, paddingBottom: 16, gap: 14 },
  brandRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  me: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.08)' },
  seg: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 16, padding: 5, gap: 5 },
  segBtn: { flex: 1, paddingVertical: 13, borderRadius: 12, alignItems: 'center' },
  segOn: { backgroundColor: '#fff' },
  segText: { color: C.navyMuted, fontWeight: '600', fontSize: 17 },
  footer: { borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.surface, paddingHorizontal: 12, paddingTop: 10 },
  toast: { position: 'absolute', alignSelf: 'center', bottom: 24, backgroundColor: C.navy, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, maxWidth: '90%' },
});
