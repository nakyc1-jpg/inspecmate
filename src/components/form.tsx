import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { C, F, R } from '@/constants/theme';
import { useStore } from '@/lib/store';
import { Text } from './text';
import { Icon, ICONS } from './ui';

export function Field({ label, hint, ...input }: { label?: string; hint?: string } & TextInputProps) {
  return (
    <View style={{ gap: 6, flex: 1 }}>
      {!!label && <Text style={styles.label}>{label}</Text>}
      <TextInput placeholderTextColor={C.muted} {...input} style={[styles.input, input.multiline && { minHeight: 80, textAlignVertical: 'top' }, input.style]} />
      {hint && <Text style={{ fontSize: 12, color: C.muted }}>{hint}</Text>}
    </View>
  );
}

/** 비밀번호 칸: 오른쪽 눈 아이콘을 누르면 입력한 비밀번호가 보였다 숨겨졌다 해요. error: 칸 아래 빨간 안내 */
export function PasswordField({ label, error, ...input }: { label?: string; error?: string | null } & TextInputProps) {
  const { t } = useStore();
  const [show, setShow] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      {!!label && <Text style={styles.label}>{label}</Text>}
      <View style={{ justifyContent: 'center' }}>
        <TextInput placeholderTextColor={C.muted} autoCapitalize="none" autoCorrect={false} {...input} secureTextEntry={!show}
          style={[styles.input, { paddingRight: 48 }, !!error && { borderColor: C.red }, input.style]} />
        <Pressable onPress={() => setShow(v => !v)} hitSlop={8} accessibilityRole="button" accessibilityLabel={t(show ? 'auth.hidePw' : 'auth.showPw')}
          style={{ position: 'absolute', right: 6, width: 38, height: 38, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={show ? ICONS.eyeOff : ICONS.eye} color={C.muted} size={20} />
        </Pressable>
      </View>
      {!!error && <Text style={{ fontSize: 12, color: C.red }}>{error}</Text>}
    </View>
  );
}

export function Checkbox({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <Pressable onPress={() => onChange(!checked)} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }} accessibilityRole="checkbox" accessibilityState={{ checked }}>
      <View style={[styles.box, checked && { backgroundColor: C.primary, borderColor: C.primary }]}>
        {checked && <Text style={{ color: '#fff', fontSize: 12, fontWeight: '800' }}>✓</Text>}
      </View>
      <Text style={{ flex: 1, fontSize: 13, color: C.fg, lineHeight: 19 }}>{label}</Text>
    </Pressable>
  );
}

/** 1~5점 선택 */
export function ScorePicker({ value, onChange }: { value?: number; onChange: (n: number) => void }) {
  const { t } = useStore();
  return (
    <View style={{ gap: 3 }}>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {[1, 2, 3, 4, 5].map(n => (
          <Pressable key={n} onPress={() => onChange(n)} style={[styles.score, value === n && { backgroundColor: C.primary, borderColor: C.primary }]} accessibilityLabel={t('score', { n })} accessibilityState={{ selected: value === n }}>
            <Text style={{ fontWeight: '600', fontSize: 13, color: value === n ? '#fff' : C.fg }}>{n}</Text>
          </Pressable>
        ))}
      </View>
      {/* 1과 5 중 어느 쪽이 좋은지 항상 보이게 */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ fontSize: 11, color: C.red }}>{t('form.scaleLow')}</Text>
        <Text style={{ fontSize: 11, color: C.primary }}>{t('form.scaleHigh')}</Text>
      </View>
    </View>
  );
}

/** 숫자 − n + (침실·욕실·주차 개수) */
export function Stepper({ label, value, onChange, min = 0, max = 9 }: { label: string; value: number; onChange: (n: number) => void; min?: number; max?: number }) {
  const btn = (d: number, sign: string) => (
    <Pressable onPress={() => onChange(Math.min(max, Math.max(min, value + d)))} disabled={d < 0 ? value <= min : value >= max} hitSlop={6}
      accessibilityLabel={`${label} ${sign}`} style={({ pressed }) => [styles.step, pressed && { borderColor: C.primary }, (d < 0 ? value <= min : value >= max) && { opacity: 0.35 }]}>
      <Text style={{ fontSize: 16, fontWeight: '700', color: C.primary }}>{sign}</Text>
    </Pressable>
  );
  return (
    <View style={{ gap: 6, flex: 1 }}>
      <Text style={styles.label}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {btn(-1, '−')}
        <Text style={{ minWidth: 18, textAlign: 'center', fontSize: 16, fontWeight: '700', color: C.fg }} accessibilityLiveRegion="polite">{value}</Text>
        {btn(1, '+')}
      </View>
    </View>
  );
}

/** 칩 하나 (선택형 버튼). tone: 선택됐을 때 색 (문제 답은 red) */
export function Chip({ label, on, onPress, tone = 'primary', small }: { label: string; on: boolean; onPress: () => void; tone?: 'primary' | 'red' | 'muted'; small?: boolean }) {
  const color = tone === 'red' ? C.red : tone === 'muted' ? C.muted : C.primary;
  const bg = tone === 'red' ? C.redTint : tone === 'muted' ? C.bg : C.tint;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }} hitSlop={2}
      style={[styles.chip, small && { paddingVertical: 5, paddingHorizontal: 10 }, on && { borderColor: color, backgroundColor: on && tone === 'primary' ? C.primary : bg }]}>
      <Text style={{ fontSize: small ? 12 : 13, fontWeight: '600', color: on ? (tone === 'primary' ? '#fff' : color) : C.fg }}>{label}</Text>
    </Pressable>
  );
}

export function StarPicker({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const { t } = useStore();
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {[1, 2, 3, 4, 5].map(n => (
        <Pressable key={n} onPress={() => onChange(n)} accessibilityLabel={t('score', { n })}>
          <Text style={{ fontSize: 30, color: n <= value ? C.star : C.line }}>★</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 13, fontWeight: '600', color: C.fg },
  input: { borderWidth: 1, borderColor: C.line, backgroundColor: C.surface, borderRadius: R.input, paddingHorizontal: 12, paddingVertical: 11, fontSize: 15, color: C.fg, fontFamily: F.regular },
  box: { width: 20, height: 20, borderRadius: 5, borderWidth: 1.5, borderColor: C.line, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  step: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: C.line, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' },
  chip: { borderWidth: 1.5, borderColor: C.line, backgroundColor: C.surface, borderRadius: 999, paddingVertical: 7, paddingHorizontal: 12 },
  score: { flex: 1, borderWidth: 1, borderColor: C.line, backgroundColor: C.surface, borderRadius: 8, paddingVertical: 7, alignItems: 'center' },
});
