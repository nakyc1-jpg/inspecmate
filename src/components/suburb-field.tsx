// Suburb 칸 (2026-12-25 YC): 몇 글자나 우편번호를 치면 "Toowong QLD 4066" 목록이 나오고, 골라야 들어가요.
// 고르면 우편번호도 같이 저장돼요. 지금은 QLD만 서비스해요.
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { C, R } from '@/constants/theme';
import { searchSuburbs, suburbLabel, type Suburb } from '@/lib/suburbs';
import { useStore } from '@/lib/store';

import { Field } from './form';
import { Button, Icon, ICONS, T } from './ui';

export function SuburbField({ suburb, postcode, onChange }: {
  suburb: string; postcode: string;
  /** postcode = '' 이면 아직 목록에서 안 고른 상태 */
  onChange: (v: { suburb: string; postcode: string }) => void;
}) {
  const { t } = useStore();
  const chosen = !!postcode && !!suburb;
  const q = chosen ? '' : suburb;
  const hits = useMemo(() => (q ? searchSuburbs(q, 6) : []), [q]);

  if (chosen) {
    return (
      <View style={{ gap: 6 }}>
        <T v="small" style={{ fontWeight: '600' }}>{t('new.suburb')}</T>
        <View style={styles.chosen}>
          <Icon name={ICONS.pin} color={C.primary} size={16} />
          <T v="body" style={{ flex: 1, fontWeight: '600' }}>{suburbLabel({ name: suburb, postcode })}</T>
          {/* 작은 버튼은 alignSelf: flex-start라 감싸서 세로 가운데에 둬요 */}
          <View style={{ alignSelf: 'center' }}>
            <Button small kind="ghost" label={t('sub.change')} onPress={() => onChange({ suburb, postcode: '' })} />
          </View>
        </View>
      </View>
    );
  }

  const pick = (s: Suburb) => onChange({ suburb: s.name, postcode: s.postcode });
  return (
    <View style={{ gap: 6 }}>
      <Field label={t('new.suburb')} value={q} placeholder={t('sub.ph')} autoCorrect={false}
        onChangeText={v => onChange({ suburb: v, postcode: '' })} />
      {hits.length > 0 && (
        <View style={styles.list}>
          {hits.map((s, i) => (
            <Pressable key={s.name + s.postcode} onPress={() => pick(s)} accessibilityRole="button"
              style={({ pressed }) => [styles.item, i > 0 && styles.sep, pressed && { backgroundColor: C.tint }]}>
              <T v="body">{s.name}</T>
              <T v="small" style={{ color: C.muted }}>QLD {s.postcode}</T>
            </Pressable>
          ))}
        </View>
      )}
      {!!q.trim() && hits.length === 0 && <T v="xs" style={{ color: C.red }}>{t('sub.none')}</T>}
      {!!q.trim() && hits.length > 0 && <T v="xs">{t('sub.pick')}</T>}
    </View>
  );
}

const styles = StyleSheet.create({
  chosen: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: C.primary, backgroundColor: C.tint, borderRadius: R.input, paddingLeft: 12, paddingRight: 6, paddingVertical: 6, minHeight: 46 },
  list: { borderWidth: 1, borderColor: C.line, borderRadius: R.input, backgroundColor: C.surface, overflow: 'hidden' },
  item: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 11 },
  sep: { borderTopWidth: 1, borderTopColor: C.line },
});
