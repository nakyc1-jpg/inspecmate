import { useLocalSearchParams } from 'expo-router';

import { LegalBody } from '@/components/legal-view';
import { Screen } from '@/components/screen';
import { LEGAL_PAGES, type LegalId } from '@/lib/legal';
import { useStore } from '@/lib/store';

/** /legal/terms, /legal/refunds, /legal/privacy */
export default function LegalScreen() {
  const { doc } = useLocalSearchParams<{ doc: string }>();
  const { t } = useStore();
  const id: LegalId = LEGAL_PAGES.includes(doc as LegalId) ? (doc as LegalId) : 'terms';
  return (
    <Screen back={t('back.list')}>
      <LegalBody id={id} />
    </Screen>
  );
}
