// Mate 본인에게 보이는 노쇼·늦은 취소 안내 (2026-12-25 YC)
// 최근 90일 벌점: 노쇼 1, 24시간 안 취소 0.5 → 2면 14일 지원 제한, 3이면 계정 정지.
// 데이터는 supabase_mate_reliability.sql 의 my_reliability 함수. SQL 전이거나 기록이 없으면 아무것도 안 보여요.
import { useEffect, useState } from 'react';

import * as live from '@/lib/live';
import { useStore } from '@/lib/store';

import { Callout, ICONS, T } from './ui';

export function ReliabilityNote() {
  const { t, live: isLive, session, fmtDate } = useStore();
  const [r, setR] = useState<live.MyReliability | null>(null);
  const uid = session?.user.id;
  useEffect(() => {
    if (!isLive || !uid) return;
    let on = true;
    live.myReliability().then(x => { if (on) setR(x); }).catch(() => {});
    return () => { on = false; };
  }, [isLive, uid]);
  if (!r || (r.points <= 0 && !r.blockedUntil && !r.suspended)) return null;
  if (r.suspended) return <Callout tone="red" icon={ICONS.info}>{t('rel.suspended')}</Callout>;
  if (r.blockedUntil) {
    return <Callout tone="red" icon={ICONS.info}>{t('rel.blocked', { date: fmtDate(r.blockedUntil.slice(0, 10)) })}</Callout>;
  }
  return (
    <Callout tone="amber" icon={ICONS.info}>
      <T v="small">{t('rel.warn', { points: r.points, noShows: r.noShows, late: r.lateCancels })}</T>
    </Callout>
  );
}
