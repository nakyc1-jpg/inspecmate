// 주소 칸 자동완성 (2026-12-26 YC): 몇 글자 치면 실제 주소 목록이 뜨고, 고르면 주소·Suburb·우편번호가 한 번에 채워져요.
// 목록에 없거나(호실 번호 등) 검색이 안 되면 그냥 직접 쓰면 돼요.
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { C, R } from '@/constants/theme';
import { addressDetails, keepUnit, newSession, suggestAddress, type AddressHit, type AddressPick } from '@/lib/address';
import { useStore } from '@/lib/store';

import { Field } from './form';
import { Icon, ICONS, T } from './ui';

export function AddressField({ value, onChangeText, onPick, label, placeholder, suburb }: {
  value: string; label: string; placeholder?: string;
  /** 이미 목록에서 고른 Suburb (그 동네 주소를 먼저) */
  suburb?: string;
  onChangeText: (v: string) => void;
  /** 목록에서 고르면 불려요. address는 칸에 넣을 글자 (친 호실 번호 포함) */
  onPick: (p: AddressPick & { address: string }) => void;
}) {
  const { t } = useStore();
  const [hits, setHits] = useState<AddressHit[]>([]);
  const [busy, setBusy] = useState(false);
  const typed = useRef(false); // 사람이 친 글자일 때만 찾아요 (링크 자동 채우기·고른 뒤에는 안 찾음)
  const session = useRef(newSession());
  const seq = useRef(0);

  useEffect(() => {
    if (!typed.current || value.trim().length < 4) { setHits([]); return; }
    const my = ++seq.current;
    const timer = setTimeout(async () => {
      const r = await suggestAddress(value, session.current, suburb);
      if (my === seq.current) setHits(r);
    }, 400);
    return () => clearTimeout(timer);
  }, [value, suburb]);

  async function pick(h: AddressHit) {
    setBusy(true);
    const p = await addressDetails(h.id, session.current);
    setBusy(false);
    typed.current = false; setHits([]);
    session.current = newSession();
    if (!p) { onChangeText(h.main); return; }
    onPick({ ...p, address: keepUnit(value, p) || h.main });
  }

  return (
    <View style={{ gap: 6 }}>
      <Field label={label} value={value} placeholder={placeholder} autoCorrect={false} autoComplete="off"
        onChangeText={v => { typed.current = true; onChangeText(v); }} />
      {hits.length > 0 && (
        <View style={styles.list}>
          {hits.map((h, i) => (
            <Pressable key={h.id} onPress={() => pick(h)} disabled={busy} accessibilityRole="button"
              style={({ pressed }) => [styles.item, i > 0 && styles.sep, pressed && { backgroundColor: C.tint }]}>
              <Icon name={ICONS.pin} color={C.muted} size={16} />
              <View style={{ flex: 1 }}>
                <T v="body">{h.main}</T>
                {!!h.secondary && <T v="xs">{h.secondary}</T>}
              </View>
            </Pressable>
          ))}
          <View style={[styles.sep, { paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
            {busy && <ActivityIndicator size="small" color={C.primary} />}
            <T v="xs" style={{ flex: 1 }}>{t('addr.manual')}</T>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { borderWidth: 1, borderColor: C.line, borderRadius: R.input, backgroundColor: C.surface, overflow: 'hidden' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10 },
  sep: { borderTopWidth: 1, borderTopColor: C.line },
});
