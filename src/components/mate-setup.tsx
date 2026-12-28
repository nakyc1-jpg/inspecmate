// 실서비스 모드의 Mate 등록·정산 설정 안내 (Stripe Connect). 데모 모드에서는 아무것도 표시하지 않습니다.
import { useEffect, useRef, useState } from 'react';

import { FEE_MIN, FEE_TIERS, pctOf } from '@/lib/domain';
import { useStore } from '@/lib/store';

import { Button, Callout, Card, ICONS, T } from './ui';

export function MateSetup() {
  const { live, isMate, profile, setupPayouts, showToast, t } = useStore();
  const [busy, setBusy] = useState(false);
  const checked = useRef(false);
  const pending = live && isMate && !profile?.payouts_enabled;
  // Stripe 정산 설정에서 돌아왔을 때(웹은 페이지가 새로 열림) 상태를 한 번 확인합니다.
  useEffect(() => {
    if (!pending || checked.current) return;
    checked.current = true;
    setupPayouts(true);
  }, [pending, setupPayouts]);
  if (!live) return null;
  const pct = `${pctOf(1 - FEE_TIERS[0].rate)}–${pctOf(1 - FEE_MIN)}`; // 80–87.5

  async function go() {
    setBusy(true);
    const ready = await setupPayouts();
    setBusy(false);
    if (ready !== null) showToast(t(ready ? 'mate.ready' : 'mate.notReady')); // 오류면 오류 안내를 그대로 둠
  }

  if (!isMate) {
    return (
      <Card>
        <T v="title">{t('mate.joinTitle')}</T>
        <T v="muted">{t('mate.joinBody', { pct })}</T>
        <Button label={busy ? t('loading') : t('mate.joinCta')} disabled={busy} onPress={go} />
      </Card>
    );
  }
  if (!profile?.payouts_enabled) {
    return (
      <Callout tone="amber" icon={ICONS.wallet}>
        <T v="small">{t('mate.notReady')}</T>
        <Button small label={busy ? t('loading') : t('earn.payoutsCta')} disabled={busy} onPress={go} />
      </Callout>
    );
  }
  return null;
}
