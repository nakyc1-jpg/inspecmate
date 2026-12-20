// Mate의 "새 의뢰 알림 위치". 지금 있는 곳(GPS)을 한 번 저장해 두면,
// 그 위치에서 5km 안에 새 의뢰가 올라올 때 알림을 받고(30분 뒤 지원자가 없으면 10km까지), 일감 목록에 거리가 보입니다.
// 정확한 위치 대신 약 100m 단위로 저장하고, 본인만 볼 수 있습니다.
import * as Location from 'expo-location';
import { useState } from 'react';
import { View } from 'react-native';

import { C } from '@/constants/theme';
import { ALERT } from '@/lib/domain';
import type { MateArea } from '@/lib/live';
import { useStore } from '@/lib/store';

import { Checkbox } from './form';
import { Button, Callout, Card, ICONS, Icon, Row, T } from './ui';

export function AlertArea({ area, onSave }: { area: MateArea | null; onSave: (a: MateArea | null) => Promise<boolean> }) {
  const { t, showToast, profile, setJobEmail } = useStore();
  const [busy, setBusy] = useState(false);
  // 이메일 알림 켜기/끄기 (알림 SQL 실행 뒤에만 보여요)
  const email = profile?.jobEmail !== undefined && (
    <View style={{ gap: 4 }}>
      <Checkbox checked={!!profile.jobEmail} label={t('alertArea.email')}
        onChange={async on => { if (await setJobEmail(on)) showToast(t(on ? 'alertArea.emailOn' : 'alertArea.emailOff')); }} />
      <T v="xs">{t('alertArea.emailHint')}</T>
    </View>
  );

  async function save() {
    setBusy(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) { showToast(t('alertArea.noPermission')); return; }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const { latitude: lat, longitude: lng } = pos.coords;
      // 동네 이름은 휴대폰에서만 (웹은 지원 안 함). 없어도 괜찮아요.
      let label = '';
      try {
        const [place] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
        label = place?.district || place?.city || place?.subregion || '';
      } catch { /* 무시 */ }
      if (await onSave({ lat, lng, label })) showToast(t('alertArea.saved'));
    } catch {
      showToast(t('checkin.noLocation'));
    } finally {
      setBusy(false);
    }
  }

  const rule = t('alertArea.rule', { near: ALERT.NEAR_KM, far: ALERT.FAR_KM, min: ALERT.EXPAND_MIN });
  if (!area) {
    return (
      <Callout tone="amber" icon={ICONS.pin}>
        <T v="title">{t('alertArea.title')}</T>
        <T v="small">{t('alertArea.unsetBody')} {rule}</T>
        <Button small label={busy ? t('loading') : t('alertArea.set')} disabled={busy} onPress={save} />
        {email}
      </Callout>
    );
  }
  return (
    <Card>
      <Row>
        <Icon name={ICONS.pin} color={C.primary} size={18} />
        <T v="title" style={{ flex: 1 }}>{area.label ? t('alertArea.setNamed', { place: area.label }) : t('alertArea.setPlain')}</T>
      </Row>
      <T v="small">{rule}</T>
      <Row>
        <Button small kind="ghost" label={busy ? t('loading') : t('alertArea.update')} disabled={busy} onPress={save} />
        <Button small kind="ghost" label={t('alertArea.clear')} disabled={busy} onPress={async () => { if (await onSave(null)) showToast(t('alertArea.cleared')); }} />
      </Row>
      {email}
    </Card>
  );
}
