import { router } from 'expo-router';

import { Screen } from '@/components/screen';
import { Button, Card, ICONS, Icon, KV, Row, T } from '@/components/ui';
import { C } from '@/constants/theme';
import type { Key } from '@/lib/i18n';
import { LEGAL_IDS } from '@/lib/legal';
import { useStore } from '@/lib/store';

const ITEMS = [ICONS.shield, ICONS.lock, ICONS.pin, ICONS.info];

export default function Trust() {
  const { reset, showToast, t } = useStore();
  return (
    <Screen>
      <T v="h2">{t('trust.title')}</T>
      {ITEMS.map((icon, i) => (
        <Card key={i}>
          <Row><Icon name={icon} color={C.primary} /><T v="title" style={{ flex: 1 }}>{t(`trust.${i + 1}.t` as Key)}</T></Row>
          <T v="muted">{t(`trust.${i + 1}.d` as Key)}</T>
        </Card>
      ))}
      <Card>
        <T v="sec">{t('trust.refunds')}</T>
        <KV rows={[1, 2, 3, 4].map(n => [t(`trust.r${n}.k` as Key), t(`trust.r${n}.v` as Key)])} />
      </Card>
      <Card>
        <T v="sec">{t('legal.section')}</T>
        {LEGAL_IDS.map(id => (
          <Button key={id} kind="ghost" small label={t(`legal.${id}` as Key)} onPress={() => router.push(`/legal/${id}`)} />
        ))}
      </Card>
      <Button kind="ghost" label={t('trust.reset')} onPress={() => { reset(); showToast(t('trust.resetDone')); router.replace('/'); }} />
    </Screen>
  );
}
