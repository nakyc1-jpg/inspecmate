import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { C, F, R } from '@/constants/theme';
import { useStore } from '@/lib/store';
import { Text } from './text';

export function Field({ label, hint, ...input }: { label?: string; hint?: string } & TextInputProps) {
  return (
    <View style={{ gap: 6, flex: 1 }}>
      {!!label && <Text style={styles.label}>{label}</Text>}
      <TextInput placeholderTextColor={C.muted} {...input} style={[styles.input, input.multiline && { minHeight: 80, textAlignVertical: 'top' }, input.style]} />
      {hint && <Text style={{ fontSize: 12, color: C.muted }}>{hint}</Text>}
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
  score: { flex: 1, borderWidth: 1, borderColor: C.line, backgroundColor: C.surface, borderRadius: 8, paddingVertical: 7, alignItems: 'center' },
});
