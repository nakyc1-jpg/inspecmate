// 인스펙션 대리 확인서 (Inspection Authority)
// - 의뢰인: 의뢰를 등록할 때 이름을 적고 동의 = 서명. 예전 의뢰나 주소를 바꾼 의뢰는 의뢰 화면에서 다시 서명
// - Mate: 선정(결제)되면 영어 확인서를 열어 중개인에게 보여 줘요
// 확인서 문구는 영어가 기준이고, 변호사 검토 전 초안이에요. 바뀌면 SQL의 wording_version도 올려 주세요.
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { C, F } from '@/constants/theme';
import type { Job } from '@/lib/domain';
import { BUSINESS } from '@/lib/legal';
import { useStore } from '@/lib/store';

import { Checkbox, Field } from './form';
import { Button, Callout, Card, ICONS, T } from './ui';
import { Text } from './text';

/** 손글씨 느낌 글꼴 (서명 모양). 기기에 없으면 기본 필기체로 */
const SCRIPT = Platform.select({ ios: 'Snell Roundhand', android: 'cursive', default: '"Segoe Script", "Brush Script MT", "Snell Roundhand", cursive' });

/** 서명할 수 있는 단계 (Mate가 체크인하기 전) */
export const canSignAuthority = (job: Job) => job.status === 'open' || job.status === 'assigned';
/** 확인서 이름은 2~100자 */
export const validAuthorityName = (s: string) => s.trim().length >= 2 && s.trim().length <= 100;

/**
 * 이름 + 동의 체크 (의뢰 등록 화면과 서명 카드가 같이 써요).
 * 신청을 쉽게 (2026-12-25 YC): 가입한 이름으로 체크 한 번이면 서명. 이름은 "이름 바꾸기"를 눌렀거나 비어 있을 때만 칸을 보여요.
 */
export function AuthorityFields({ name, agreed, onName, onAgreed }: { name: string; agreed: boolean; onName: (v: string) => void; onAgreed: (v: boolean) => void }) {
  const { t } = useStore();
  const [editName, setEditName] = useState(false); // 한 번 고치기 시작하면 칸을 계속 보여요
  const showField = editName || !validAuthorityName(name);
  return (
    <View style={{ gap: 6 }}>
      {showField && (
        <Field label={t('authz.name')} hint={t('authz.nameHint')} placeholder={t('authz.namePh')} value={name} onChangeText={v => { setEditName(true); onName(v); }} autoCapitalize="words" autoCorrect={false} />
      )}
      <Checkbox checked={agreed} onChange={onAgreed}
        label={validAuthorityName(name) ? t('authz.agreeAs', { name: name.trim() }) : t('authz.agree')} />
      {agreed && validAuthorityName(name) && (
        // 체크하면 확인서에 들어갈 서명 모양을 바로 보여 줘요 (2026-12-26 YC: 의뢰인이 자기 서명을 보고 신청)
        <View style={{ marginLeft: 30, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, borderColor: C.line, backgroundColor: C.surface, alignSelf: 'flex-start', minWidth: 200 }}>
          <T v="xs" style={{ color: C.muted }}>{t('authz.sigPreview')}</T>
          <Text style={{ fontFamily: SCRIPT, fontSize: 26, lineHeight: 36, color: '#1B2A4A' }}>{titleCase(name.trim().replace(/\s+/g, ' '))}</Text>
        </View>
      )}
      {!showField && (
        <Pressable onPress={() => setEditName(true)} accessibilityRole="button" hitSlop={6} style={{ alignSelf: 'flex-start', marginLeft: 30 }}>
          <T v="xs" style={{ color: C.primary, fontWeight: '600' }}>{t('authz.changeName')}</T>
        </Pressable>
      )}
    </View>
  );
}

/** 의뢰 등록 화면의 확인서 칸: 카드 없이 체크 한 줄 */
export function AuthorityNew(props: { name: string; agreed: boolean; onName: (v: string) => void; onAgreed: (v: boolean) => void }) {
  return <AuthorityFields {...props} />;
}

/** 의뢰인 의뢰 화면: 서명 전이면 서명 카드, 서명했으면 확인서 보기 */
export function ClientAuthority({ job }: { job: Job }) {
  const { t, profile, signAuthority, showToast, fmtDate } = useStore();
  const [name, setName] = useState(profile?.full_name ?? '');
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!job.mine) return null;

  if (job.authority) {
    if (!canSignAuthority(job) && job.status !== 'checked_in') return null;
    return (
      <View style={{ gap: 6 }}>
        <Callout tone="green" icon={ICONS.check}>{t('authz.done', { name: job.authority.name, date: fmtDate(job.authority.signedAt.slice(0, 10)) })}</Callout>
        <Button small kind="ghost" label={t('authz.view')} onPress={() => router.push(`/authority/${job.id}`)} />
      </View>
    );
  }
  if (!canSignAuthority(job)) return null;
  return (
    <Card>
      <T v="title">{t('authz.signTitle')}</T>
      <T v="small">{t('authz.signBody')}</T>
      <AuthorityFields name={name} agreed={agreed} onName={setName} onAgreed={setAgreed} />
      <Button label={busy ? t('loading') : t('authz.sign')} disabled={busy || !agreed || !validAuthorityName(name)} onPress={async () => {
        setBusy(true);
        const ok = await signAuthority(job.id, name.trim());
        setBusy(false);
        if (ok) showToast(t('authz.signed'));
      }} />
    </Card>
  );
}

/** 담당 Mate 일감 화면: 확인서 열기 (점검 전·점검 중) */
export function MateAuthority({ job }: { job: Job }) {
  const { t, meId } = useStore();
  if (job.mateId !== meId || (job.status !== 'assigned' && job.status !== 'checked_in')) return null;
  if (!job.authority) return <Callout tone="amber" icon={ICONS.info}>{t('authz.mateMissing')}</Callout>;
  return (
    <Card>
      <T v="title">{t('authz.title')}</T>
      <T v="small">{t('authz.mateNote')}</T>
      <Button label={t('authz.view')} onPress={() => router.push(`/authority/${job.id}`)} />
    </Card>
  );
}

/* ---------- 확인서 본문 (영어) ---------- */
const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** 'YYYY-MM-DD' 또는 ISO 시각 → 'Saturday 28 December 2026' */
export function longDate(s: string, weekday = true) {
  const d = new Date(s.length <= 10 ? s + 'T00:00' : s);
  return `${weekday ? WEEKDAY[d.getDay()] + ' ' : ''}${d.getDate()} ${MONTH[d.getMonth()]} ${d.getFullYear()}`;
}
/** '14:30' → '2:30 pm' */
export function ampm(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h)) return hhmm;
  return `${h % 12 || 12}:${String(m || 0).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}
/** 확인서 번호: 의뢰 id 앞 8자리 */
export const authorityRef = (job: Job) => 'INS-' + job.id.replace(/-/g, '').slice(0, 8).toUpperCase();

/**
 * 확인서 문구 버전. 문구를 바꾸면 여기와 SQL(job_authorities.wording_version 기본값)을 같이 올리고,
 * 예전 버전으로 서명한 확인서는 그때 문구 그대로 보이게 아래 분기를 남겨 두세요.
 * - 2026-12-25: 첫 문구
 * - 2026-12-26: Mate 미정 문구, 중개인 안내를 따르고 사람·세입자 물건은 안 찍는다는 문장 추가
 */
export const WORDING_VERSION = '2026-12-26';

/** 단어 첫 글자를 대문자로 ('21a phillips st' → '21A Phillips St', 'caleb ko' → 'Caleb Ko'). 나머지 글자는 그대로 (McDonald 유지) */
export function titleCase(s: string) {
  return s.trim().split(/\s+/).map(w => {
    const i = w.search(/[^\d]/); // 숫자 뒤 첫 글자 (21a → 21A, Phillips → Phillips)
    if (i < 0) return w;
    return w.slice(0, i) + w.charAt(i).toUpperCase() + w.slice(i + 1);
  }).join(' ');
}
/** '21A Phillips St, Spring Hill QLD 4000' (서비스 지역은 브리즈번이라 QLD) */
export const letterAddress = (job: Job) => `${titleCase(job.address)}, ${titleCase(job.suburb)} QLD${job.postcode ? ' ' + job.postcode : ''}`;

/** 서명 시각 (브리즈번, 서머타임 없음 UTC+10) → '25 December 2026, 2:31 pm' */
function brisbaneStamp(iso: string) {
  const d = new Date(new Date(iso).getTime() + 10 * 3600e3);
  const hh = `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
  return `${d.getUTCDate()} ${MONTH[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${ampm(hh)}`;
}
/** 손글씨 느낌 글꼴 (기기에 있는 글꼴만 써요) */

/** 중개인에게 보여 주는 영어 확인서. mateName이 없으면(Mate 선택 전 미리보기) 'To be confirmed' */
export function AuthorityLetter({ job, mateName }: { job: Job; mateName?: string }) {
  const a = job.authority;
  const v1 = a?.version === '2026-12-25'; // 첫 문구로 서명한 확인서는 그 문구 그대로
  const client = a ? titleCase(a.name) : '—';
  const mate = mateName ? titleCase(mateName) : undefined;
  const line = (label: string, value: string) => (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <Text style={[L.label, { width: 112 }]}>{label}</Text>
      <Text style={[L.body, { flex: 1, fontWeight: '600' }]}>{value}</Text>
    </View>
  );
  const bullet = (s: string) => <Text style={L.body}>{'•  ' + s}</Text>;
  const who = v1 ? (mate || 'the Inspecto Mate I choose')
    : mate ? `${mate}, the Inspecto Mate assigned to this booking,` : 'the Inspecto Mate assigned to this booking';
  return (
    <View style={{ backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: C.line, padding: 20, gap: 14 }}>
      <View style={{ gap: 2 }}>
        <Text style={{ fontFamily: F.display, fontSize: 13, color: C.primary, letterSpacing: 1 }}>INSPECTO</Text>
        <Text style={{ fontFamily: F.display, fontSize: 22, color: C.fg }}>Inspection Authority</Text>
        <Text style={L.label}>{`Ref ${authorityRef(job)}`}</Text>
      </View>
      <View style={{ gap: 6 }}>
        {line('To', job.agent ? `${job.agent} (property manager / leasing agent)` : 'The property manager / leasing agent')}
        {line('Property', letterAddress(job))}
        {line('Inspection', `${longDate(job.date)}, ${ampm(job.time)}`)}
        {line('Representative', mate || (v1 ? 'the Inspecto Mate I choose' : 'To be confirmed (Inspecto Mate)'))}
      </View>
      <Text style={L.body}>
        {`I, ${client}, am interested in renting the property above. I authorise ${who} to attend the inspection on my behalf, including if the inspection time for this booking changes.`}
      </Text>
      <View style={{ gap: 4 }}>
        <Text style={[L.body, { fontWeight: '700' }]}>My representative may:</Text>
        {bullet('view the property during the inspection')}
        {bullet('take photos and video of the property for me')}
        {bullet('ask questions about the property for me')}
      </View>
      <View style={{ gap: 4 }}>
        <Text style={[L.body, { fontWeight: '700' }]}>My representative may not:</Text>
        {bullet('apply for, sign or agree to a lease for me')}
        {bullet('pay any money, collect keys or sign any document for me')}
      </View>
      {!v1 && (
        <Text style={L.body}>My representative will follow your instructions at the inspection and will not photograph people or the current tenant’s personal belongings.</Text>
      )}
      <Text style={L.body}>Please send the application link or form to me directly. My representative will show photo ID on request.</Text>
      <View style={{ borderTopWidth: 1, borderTopColor: C.line, paddingTop: 12, gap: 4 }}>
        {a ? (
          <>
            <Text style={L.label}>Signature</Text>
            <Text style={{ fontFamily: SCRIPT, fontSize: 30, lineHeight: 40, color: '#1B2A4A' }}>{client}</Text>
            <Text style={L.body}>{`${client} · ${brisbaneStamp(a.signedAt)} (Brisbane time)`}</Text>
            <Text style={L.label}>Signed electronically in the Inspecto app.</Text>
          </>
        ) : <Text style={L.body}>Not signed yet.</Text>}
        <Text style={L.label}>{`Questions? ${BUSINESS.email} · quote Ref ${authorityRef(job)}`}</Text>
      </View>
    </View>
  );
}
const L = {
  body: { fontSize: 15, lineHeight: 22, color: C.fg },
  label: { fontSize: 13, lineHeight: 19, color: C.muted },
} as const;

/** 웹: 인쇄 · PDF로 저장 */
export function PrintButton() {
  const { t } = useStore();
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.print) return null;
  return <Button small kind="ghost" label={t('authz.print')} onPress={() => window.print()} />;
}
