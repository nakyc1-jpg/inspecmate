// 달력에서 날짜 고르기 (리포트의 입주 가능일·신청 마감일, 2026-12-18 YC)
// 휴대폰·웹 모두 같은 화면이 나오도록 다른 라이브러리 없이 직접 그립니다.
// 값은 'YYYY-MM-DD' 문자열입니다.
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { C, R } from '@/constants/theme';
import { calendarText, formatFullDate } from '@/lib/i18n';
import { useStore } from '@/lib/store';

const pad = (n: number) => String(n).padStart(2, '0');
export const isoOf = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const todayIso = () => { const d = new Date(); return isoOf(d.getFullYear(), d.getMonth(), d.getDate()); };

/** 날짜 칸: 누르면 아래에 달력이 열리고, 날짜를 누르면 닫힘. min: 이 날짜('YYYY-MM-DD', 'today' 가능)보다 앞은 못 고름 */
export function DateField({ value, onChange, min }: { value?: string; onChange: (iso: string) => void; min?: string }) {
  const { t, lang } = useStore();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 6, flex: 1 }}>
      <Pressable onPress={() => setOpen(o => !o)} accessibilityRole="button" accessibilityState={{ expanded: open }}
        style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: open ? C.primary : C.line, borderRadius: R.input, backgroundColor: C.surface, paddingHorizontal: 12, paddingVertical: 9 }}>
        <Text style={{ fontSize: 14, color: value ? C.fg : C.muted }}>{value ? formatFullDate(value, lang) : t('ck.datePick')}</Text>
        <Text style={{ fontSize: 14 }}>📅</Text>
      </Pressable>
      {open && <Calendar value={value} min={min === 'today' ? todayIso() : min} onPick={d => { onChange(d); setOpen(false); }} />}
    </View>
  );
}

function Calendar({ value, onPick, min }: { value?: string; onPick: (iso: string) => void; min?: string }) {
  const { lang } = useStore();
  const { weekdays, monthTitle } = calendarText(lang);
  const start = value ? new Date(value + 'T00:00') : new Date();
  const [ym, setYm] = useState({ y: start.getFullYear(), m: start.getMonth() });
  const first = new Date(ym.y, ym.m, 1).getDay();
  const days = new Date(ym.y, ym.m + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const today = todayIso();
  const move = (n: number) => setYm(({ y, m }) => { const d = new Date(y, m + n, 1); return { y: d.getFullYear(), m: d.getMonth() }; });

  return (
    <View style={{ borderWidth: 1, borderColor: C.line, borderRadius: 12, backgroundColor: C.surface, padding: 10, gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <NavBtn label="‹" onPress={() => move(-1)} />
        <Text style={{ fontSize: 15, fontWeight: '700', color: C.fg }}>{monthTitle(ym.y, ym.m)}</Text>
        <NavBtn label="›" onPress={() => move(1)} />
      </View>
      <View style={{ flexDirection: 'row' }}>
        {weekdays.map((w, i) => (
          <Text key={i} style={{ flex: 1, textAlign: 'center', fontSize: 12, color: i === 0 ? C.red : C.muted }}>{w}</Text>
        ))}
      </View>
      {Array.from({ length: cells.length / 7 }, (_, r) => (
        <View key={r} style={{ flexDirection: 'row' }}>
          {cells.slice(r * 7, r * 7 + 7).map((d, i) => {
            if (!d) return <View key={i} style={{ flex: 1, height: 38 }} />;
            const iso = isoOf(ym.y, ym.m, d);
            const on = iso === value;
            const isToday = iso === today;
            const off = !!min && iso < min; // 지난 날짜 등 고를 수 없는 날
            return (
              <Pressable key={i} onPress={() => onPick(iso)} disabled={off} accessibilityRole="button" accessibilityState={{ selected: on, disabled: off }}
                style={{ flex: 1, height: 38, alignItems: 'center', justifyContent: 'center' }}>
                <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.primary : 'transparent', borderWidth: isToday && !on ? 1 : 0, borderColor: C.primary }}>
                  <Text style={{ fontSize: 14, fontWeight: on || isToday ? '700' : '400', color: on ? '#fff' : off ? C.line : i === 0 ? C.red : C.fg }}>{d}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

function NavBtn({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" hitSlop={8} style={{ width: 36, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: C.bg }}>
      <Text style={{ fontSize: 20, color: C.fg, lineHeight: 22 }}>{label}</Text>
    </Pressable>
  );
}

/** 시간 칸: 누르면 시(6~21시)와 분(10분 단위)을 골라요. 값은 'HH:MM' (2026-12-23 YC) */
const HOURS = Array.from({ length: 16 }, (_, i) => i + 6);
const MINUTES = [0, 10, 20, 30, 40, 50];
export function TimeField({ value, onChange }: { value?: string; onChange: (hhmm: string) => void }) {
  const { t } = useStore();
  const [open, setOpen] = useState(false);
  const [h, m] = /^\d{2}:\d{2}$/.test(value ?? '') ? value!.split(':').map(Number) : [NaN, NaN];
  const set = (hh: number, mm: number) => onChange(`${pad(hh)}:${pad(mm)}`);
  return (
    <View style={{ gap: 6, flex: 1 }}>
      <Pressable onPress={() => setOpen(o => !o)} accessibilityRole="button" accessibilityState={{ expanded: open }}
        style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: open ? C.primary : C.line, borderRadius: R.input, backgroundColor: C.surface, paddingHorizontal: 12, paddingVertical: 9 }}>
        <Text style={{ fontSize: 14, color: value ? C.fg : C.muted }}>{value || t('time.pick')}</Text>
        <Text style={{ fontSize: 14 }}>🕒</Text>
      </Pressable>
      {open && (
        <View style={{ borderWidth: 1, borderColor: C.line, borderRadius: 12, backgroundColor: C.surface, padding: 10, gap: 8 }}>
          <Text style={{ fontSize: 12, color: C.muted }}>{t('time.hour')}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {HOURS.map(hh => (
              <Cell key={hh} label={pad(hh)} on={hh === h} onPress={() => set(hh, Number.isNaN(m) ? 0 : m)} />
            ))}
          </View>
          <Text style={{ fontSize: 12, color: C.muted }}>{t('time.minute')}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {MINUTES.map(mm => (
              <Cell key={mm} label={`:${pad(mm)}`} on={mm === m} onPress={() => { set(Number.isNaN(h) ? 10 : h, mm); setOpen(false); }} />
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

function Cell({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }}
      style={{ minWidth: 46, paddingVertical: 8, alignItems: 'center', borderRadius: 8, borderWidth: 1, borderColor: on ? C.primary : C.line, backgroundColor: on ? C.primary : C.bg }}>
      <Text style={{ fontSize: 14, fontWeight: on ? '700' : '400', color: on ? '#fff' : C.fg }}>{label}</Text>
    </Pressable>
  );
}
