// 인스펙션 대리 확인서 화면. 의뢰인 본인과 담당 Mate만 열 수 있어요 (서명 정보는 서버 RLS가 거름)
import { useLocalSearchParams } from 'expo-router';

import { AuthorityLetter, PrintButton } from '@/components/authority';
import { Screen } from '@/components/screen';
import { Callout, ICONS, T } from '@/components/ui';
import { useJob, useStore } from '@/lib/store';

export default function AuthorityScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const job = useJob(id);
  const { t, meId, mates } = useStore();
  const isMate = !!job && job.mateId === meId && !job.mine;
  const back = t(isMate ? 'back.list' : 'back.myRequests');

  if (!job || (!job.mine && job.mateId !== meId)) return <Screen back={back}><T v="muted">{t('authz.notFound')}</T></Screen>;
  if (!job.authority) {
    return (
      <Screen back={back}>
        <T v="h2">{t('authz.title')}</T>
        <Callout tone="amber" icon={ICONS.info}>{t(isMate ? 'authz.mateMissing' : 'authz.signTitle')}</Callout>
      </Screen>
    );
  }
  const mateName = job.mateId ? mates[job.mateId]?.name : undefined;
  return (
    <Screen back={back}>
      <T v="h2">{t('authz.title')}</T>
      <T v="small">{t(isMate ? 'authz.showAgent' : mateName ? 'authz.clientNote' : 'authz.preview')}</T>
      <AuthorityLetter job={job} mateName={mateName} />
      <PrintButton />
    </Screen>
  );
}
