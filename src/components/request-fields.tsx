// 의뢰 신청서와 의뢰 수정 화면이 함께 쓰는 입력 칸들
import { Pressable, View } from 'react-native';

import { Chip, Stepper } from '@/components/form';
import { Button, Callout, ICONS, Pill, Row, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { PRIORITIES, PROPERTY_TYPES, allowsPriorities } from '@/lib/checklist';
import { MAX_OCCUPANTS, SPOKEN, TIERS, money, surchargeFor, type SpokenId, type TierId } from '@/lib/domain';
import type { Key } from '@/lib/i18n';
import { SPOKEN_NATIVE, useSpokenT } from '@/lib/spoken';
import { useStore } from '@/lib/store';

/** 매물 유형 + 침실·욕실·주차. lockBeds: 결제 뒤에는 침실 수(추가 요금)를 못 바꿔요 */
export function PropertyFields({ propertyType, bedrooms, bathrooms, parking, onChange, lockBeds }: {
  propertyType: string; bedrooms: number; bathrooms: number; parking: number;
  onChange: (p: Partial<{ propertyType: string; bedrooms: number; bathrooms: number; parking: number }>) => void;
  lockBeds?: boolean;
}) {
  const { t } = useStore();
  return (
    <>
      <View style={{ gap: 8 }}>
        <T v="small" style={{ fontWeight: '600' }}>{t('new.ptype')}</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }} accessibilityRole="radiogroup">
          {PROPERTY_TYPES.map(p => (
            <Chip key={p} label={t(`ptype.${p}` as Key)} on={propertyType === p} onPress={() => {
              if (lockBeds) return onChange({ propertyType: p });
              if (p === 'studio') onChange({ propertyType: p, bedrooms: 0 });
              else if (propertyType === 'studio' && bedrooms === 0) onChange({ propertyType: p, bedrooms: 1 });
              else onChange({ propertyType: p });
            }} />
          ))}
        </View>
      </View>
      <Row style={{ alignItems: 'flex-start' }}>
        {lockBeds
          ? <View style={{ gap: 6, flex: 1 }}><T v="small" style={{ fontWeight: '600' }}>{t('new.beds')}</T><T v="body" style={{ fontWeight: '700' }}>{bedrooms} 🔒</T></View>
          : <Stepper label={t('new.beds')} value={bedrooms} onChange={n => onChange({ bedrooms: n })} />}
        <Stepper label={t('new.baths')} value={bathrooms} onChange={n => onChange({ bathrooms: n })} min={1} />
        <Stepper label={t('new.parking')} value={parking} onChange={n => onChange({ parking: n })} />
      </Row>
    </>
  );
}

/** 서비스 등급 선택 (가격에 큰 집 추가 요금 포함) */
export function TierPicker({ tier, bedrooms, onChange }: { tier: TierId; bedrooms: number; onChange: (t: TierId) => void }) {
  const { t } = useStore();
  return (
    <>
      <View style={{ gap: 8 }}>
        <T v="small" style={{ fontWeight: '600' }}>{t('new.tier')}</T>
        {TIERS.map(x => {
          const on = tier === x.id;
          return (
            <Pressable key={x.id} onPress={() => onChange(x.id)} accessibilityState={{ selected: on }}
              style={{ borderWidth: 1.5, borderColor: on ? C.primary : C.line, backgroundColor: on ? C.tint : C.surface, borderRadius: 12, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Row><T v="body" style={{ fontWeight: '600' }}>{t(`tier.${x.id}` as Key)}</T>{x.popular && <Pill label={t('tier.tag')} tone="blue" />}</Row>
                <T v="xs">{t(`tier.${x.id}.desc` as Key)}</T>
              </View>
              <T v="title" style={{ fontSize: 17 }}>{money(x.price + surchargeFor(bedrooms))}</T>
            </Pressable>
          );
        })}
      </View>
      {surchargeFor(bedrooms) > 0 && (
        <Callout icon={ICONS.home}>{t('new.surcharge', { n: bedrooms, amount: money(surchargeFor(bedrooms)) })}</Callout>
      )}
    </>
  );
}

/** "꼭 확인해 주세요" 칩 (Basic은 잠금) */
export function PriorityPicker({ tier, value, onChange, onUpgrade }: { tier: TierId; value: string[]; onChange: (v: string[]) => void; onUpgrade?: () => void }) {
  const { t } = useStore();
  const allowed = allowsPriorities(tier);
  return (
    <View style={{ gap: 8 }}>
      <T v="small" style={{ fontWeight: '600' }}>{t('new.prio')}</T>
      <T v="xs">{t('new.prioHint')}</T>
      {!allowed && (
        <Callout tone="amber" icon={ICONS.lock}>
          <T v="small">{t('new.prioLocked')}</T>
          {onUpgrade && <View style={{ marginTop: 6 }}><Button small kind="light" label={t('new.prioUpgrade')} onPress={onUpgrade} /></View>}
        </Callout>
      )}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, opacity: allowed ? 1 : 0.4 }} pointerEvents={allowed ? 'auto' : 'none'}>
        {PRIORITIES.map(p => {
          const on = allowed && value.includes(p);
          return <Chip key={p} small label={t(`prio.${p}` as Key)} on={on} onPress={() => onChange(on ? value.filter(x => x !== p) : [...value, p])} />;
        })}
      </View>
    </View>
  );
}

/** 원하는 Mate 언어: 여러 개 고를 수 있어요. 아무것도 안 고르면 '상관없음' */
export function LangPicker({ value, onChange }: { value: SpokenId[]; onChange: (v: SpokenId[]) => void }) {
  const st = useSpokenT();
  return (
    <View style={{ gap: 8 }}>
      <T v="small" style={{ fontWeight: '600' }}>{st('prefTitle')}</T>
      <T v="xs">{st('prefHint')}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        <Chip small label={st('prefAny')} on={value.length === 0} onPress={() => onChange([])} />
        {SPOKEN.map(l => {
          const on = value.includes(l);
          return <Chip key={l} small label={SPOKEN_NATIVE[l]} on={on} onPress={() => onChange(on ? value.filter(x => x !== l) : SPOKEN.filter(x => x === l || value.includes(x)))} />;
        })}
      </View>
    </View>
  );
}

/** 거주 예정 인원 (선택): 성인·아이. 0이면 입력 안 함 */
export function OccupantsPicker({ adults, children, onChange }: { adults: number; children: number; onChange: (p: { adults?: number; children?: number }) => void }) {
  const { t } = useStore();
  return (
    <View style={{ gap: 8 }}>
      <T v="small" style={{ fontWeight: '600' }}>{t('occ.title')}</T>
      <T v="xs">{t('occ.hint')}</T>
      <Row style={{ alignItems: 'flex-start' }}>
        <Stepper label={t('occ.adults')} value={adults} onChange={n => onChange({ adults: n })} max={MAX_OCCUPANTS} />
        <Stepper label={t('occ.children')} value={children} onChange={n => onChange({ children: n })} max={MAX_OCCUPANTS} />
      </Row>
    </View>
  );
}
