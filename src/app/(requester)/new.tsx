import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect } from 'expo-router';
import { createElement, useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, View } from 'react-native';

import { Checkbox, Chip, Field, Stepper } from '@/components/form';
import { Screen } from '@/components/screen';
import { Button, Callout, HouseThumb, ICONS, Pill, Row, T } from '@/components/ui';
import { C, F } from '@/constants/theme';
import { PRIORITIES, PROPERTY_TYPES, allowsPriorities } from '@/lib/checklist';
import { SPOKEN, TIERS, addDays, money, surchargeFor, type SpokenId, type TierId } from '@/lib/domain';
import { formatDate, type Key } from '@/lib/i18n';
import { agentLine, extractListingUrl, listingFromText, lookupListing, mergeListing, parseListingUrl, type Inspection, type ListingInfo } from '@/lib/listing';
import { SPOKEN_NATIVE, useSpokenT } from '@/lib/spoken';
import { useStore } from '@/lib/store';
import { bookmarkletCode, takeWebIntent } from '@/lib/web-intent';

// 데모용 예시 값. 실서비스에서는 빈 폼 (매물 링크를 붙여넣으면 자동으로 채움)
const initial = () => ({
  url: 'https://www.realestate.com.au/property-unit-qld-woolloongabba-0000',
  address: '9/120 Logan Rd',
  suburb: 'Woolloongabba',
  rent: '595',
  date: addDays(3),
  time: '11:00',
  agent: 'Ray White Woolloongabba',
  tier: 'standard' as TierId,
  notes: '',
  consent: true,
  propertyType: 'apartment',
  bedrooms: 2,
  bathrooms: 1,
  parking: 1,
  priorities: ['mould', 'aircon'] as string[],
  prefLang: 'ko' as SpokenId | '',
});

// 실서비스 모드: 빈 폼 (날짜는 3일 뒤 기본값)
const empty = () => ({
  url: '', address: '', suburb: '', rent: '', date: addDays(3), time: '11:00', agent: '', tier: 'standard' as TierId, notes: '', consent: false,
  propertyType: '', bedrooms: 1, bathrooms: 1, parking: 1, priorities: [] as string[], prefLang: '' as SpokenId | '',
});

/** 의뢰 등록. 결제는 의뢰인이 Mate를 선택할 때 합니다. */
export default function NewRequest() {
  const { live, create, showToast, t, lang } = useStore();
  const st = useSpokenT();
  const [f, setF] = useState(live ? empty : initial);
  const [busy, setBusy] = useState(false);
  // 사용자가 직접 고친 칸은 자동 채우기가 덮어쓰지 않습니다.
  const touched = useRef(new Set<string>());
  // 자동으로 채운 칸. 다른 링크를 넣으면 이 칸들은 비우고 새로 채웁니다. (데모 모드의 예시 값도 포함)
  const auto = useRef(new Set<string>(live ? [] : ['address', 'suburb', 'rent', 'agent']));
  const set = <K extends keyof typeof f>(k: K) => (v: (typeof f)[K]) => { touched.current.add(k); auto.current.delete(k); setF(p => ({ ...p, [k]: v })); };

  // 매물 링크 자동 채우기
  type Lookup = 'idle' | 'loading' | 'done' | 'partial' | 'none';
  const [lookup, setLookup] = useState<Lookup>('idle');
  const [times, setTimes] = useState<Inspection[]>([]);
  const [paste, setPaste] = useState('');
  const [pasteMsg, setPasteMsg] = useState<'done' | 'none' | null>(null);
  const lastUrl = useRef(live ? '' : f.url);
  // 집 사진: 매물 링크에서 찾은 사진(listingPhoto) 또는 직접 고른 사진(picked). 고른 사진이 우선
  const [listingPhoto, setListingPhoto] = useState<string | undefined>();
  const [picked, setPicked] = useState<string | undefined>();
  const photo = picked ?? listingPhoto;

  async function pickPhoto() {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7, allowsEditing: true, aspect: [1, 1] });
    if (!res.canceled && res.assets[0]) setPicked(res.assets[0].uri);
  }
  const reqId = useRef(0);
  // PC 북마크('Inspecto로 보내기')가 보낸 페이지 글. 링크 읽기가 끝나면 그 결과와 합쳐서 채웁니다.
  const pending = useRef<{ text?: string; image?: string } | null>(null);

  // 홈페이지에서 넘어온 매물 링크·서비스를 채웁니다 (링크가 들어가면 아래 자동 채우기가 이어서 동작)
  useFocusEffect(useCallback(() => {
    const intent = takeWebIntent();
    if (!intent) return;
    if (intent.text || intent.image) pending.current = { text: intent.text, image: intent.image };
    setF(p => ({ ...p, url: intent.listing ?? p.url, tier: intent.tier ?? p.tier }));
    if (intent.tier) touched.current.add('tier');
  }, []));

  /** 읽어온 정보로, 사용자가 직접 고치지 않은 칸만 채웁니다. */
  function apply(info: ListingInfo) {
    const agent = agentLine(info);
    const next = info.inspections?.[0];
    setF(p => {
      const out = { ...p };
      const put = (k: 'address' | 'suburb' | 'rent' | 'agent' | 'date' | 'time', v?: string) => {
        if (v && !touched.current.has(k)) { out[k] = v; auto.current.add(k); }
      };
      put('address', info.address);
      put('suburb', info.suburb);
      put('rent', info.rent ? String(info.rent) : undefined);
      put('agent', agent);
      put('date', next?.date);
      put('time', next?.time);
      return out;
    });
    if (info.inspections?.length) setTimes(info.inspections);
    if (info.image) setListingPhoto(info.image);
  }

  useEffect(() => {
    // 공유 버튼으로 복사한 글('… https://…')이나 https:// 가 빠진 링크에서도 링크만 골라냅니다.
    const url = extractListingUrl(f.url) ?? '';
    if (!url || url === lastUrl.current) return;
    const timer = setTimeout(async () => {
      lastUrl.current = url;
      if (url !== f.url.trim()) setF(p => ({ ...p, url })); // 칸에는 링크만 남김
      const id = ++reqId.current;
      setLookup('loading'); setTimes([]); setPasteMsg(null); setListingPhoto(undefined);
      // 이전 링크에서 채운 값 지우기
      const base = empty();
      const stale = [...auto.current]; // setF 안의 함수는 나중에 실행되므로 미리 복사
      setF(p => {
        const out = { ...p };
        for (const k of stale) if (k === 'address' || k === 'suburb' || k === 'rent' || k === 'agent' || k === 'date' || k === 'time') out[k] = base[k];
        return out;
      });
      auto.current.clear();
      const r = await lookupListing(url);
      if (id !== reqId.current) return; // 그 사이 링크가 바뀜
      const extra = pending.current;
      pending.current = null;
      const fromText = extra?.text ? listingFromText(extra.text, r.info.suburb) : null;
      const info = mergeListing(fromText, r.info, extra?.image ? { image: extra.image } : null);
      apply(info);
      const full = !!(info.address && info.suburb && (info.rent || info.agency));
      setLookup(full ? 'done' : info.suburb || info.address ? 'partial' : 'none');
    }, 500);
    return () => clearTimeout(timer);
  }, [f.url]);

  function fillFromText() {
    const info = listingFromText(paste, parseListingUrl(f.url).suburb || f.suburb);
    const found = !!(info.address || info.rent || info.agency || info.inspections?.length);
    if (found) apply(info);
    setPasteMsg(found ? 'done' : 'none');
  }

  const urlHint = lookup === 'loading' ? t('new.lookup.loading')
    : lookup === 'done' ? t('new.lookup.done')
    : lookup === 'partial' ? t('new.lookup.partial')
    : lookup === 'none' ? t('new.lookup.none')
    : t('new.urlHint');
  const showPaste = lookup === 'partial' || lookup === 'none' || pasteMsg !== null;
  const valid = !!(f.address && f.suburb && /^\d{4}-\d{2}-\d{2}$/.test(f.date) && /^\d{2}:\d{2}$/.test(f.time) && f.consent && !!f.propertyType);

  async function submit() {
    setBusy(true);
    const id = await create({ address: f.address, suburb: f.suburb, rent: Number(f.rent) || 0, date: f.date, time: f.time, agent: f.agent, tier: f.tier, notes: f.notes, url: f.url, photo: listingPhoto, photoUri: picked,
      propertyType: f.propertyType, bedrooms: f.bedrooms, bathrooms: f.bathrooms, parking: f.parking, priorities: allowsPriorities(f.tier) ? f.priorities : [], prefLang: f.prefLang || undefined });
    setBusy(false);
    if (!id) return;
    showToast(t('new.posted'));
    setF(live ? empty() : initial());
    touched.current.clear(); auto.current = new Set(live ? [] : ['address', 'suburb', 'rent', 'agent']); lastUrl.current = live ? '' : initial().url;
    setLookup('idle'); setTimes([]); setPaste(''); setPasteMsg(null); setListingPhoto(undefined); setPicked(undefined);
    router.push(`/job/${id}`);
  }

  return (
    <Screen>
      <T v="h2">{t('new.title')}</T>
      {!live && <T v="muted">{t('new.prefilled')}</T>}
      <Field label={t('new.url')} hint={urlHint} value={f.url} onChangeText={v => setF(p => ({ ...p, url: v }))} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="https://www.realestate.com.au/…" />
      {lookup === 'loading' && <ActivityIndicator color={C.primary} style={{ alignSelf: 'flex-start' }} />}
      {showPaste && (
        <Callout tone="amber">
          <View style={{ gap: 8 }}>
            <T v="small" style={{ fontWeight: '600' }}>{t('new.paste.title')}</T>
            <T v="xs">{t('new.paste.help')}</T>
            <Field placeholder={t('new.paste.ph')} value={paste} onChangeText={setPaste} multiline style={{ minHeight: 70, backgroundColor: C.surface }} />
            <Button small kind="light" label={t('new.paste.button')} disabled={!paste.trim()} onPress={fillFromText} />
            {pasteMsg && <T v="xs" style={{ color: pasteMsg === 'done' ? C.green : C.red }}>{t(pasteMsg === 'done' ? 'new.paste.done' : 'new.paste.none')}</T>}
            {Platform.OS === 'web' && (
              <View style={{ gap: 6, marginTop: 4, paddingTop: 8, borderTopWidth: 1, borderTopColor: C.line }}>
                <T v="small" style={{ fontWeight: '600' }}>{t('new.bookmark.title')}</T>
                <T v="xs">{t('new.bookmark.help')}</T>
                <BookmarkButton label={t('new.bookmark.button')} />
              </View>
            )}
          </View>
        </Callout>
      )}
      <View style={{ gap: 8 }}>
        <T v="small" style={{ fontWeight: '600' }}>{t('new.photo')}</T>
        <Row style={{ gap: 12, alignItems: 'center' }}>
          <HouseThumb uri={photo} size={88} />
          <View style={{ flex: 1, gap: 6 }}>
            <T v="xs">{photo && !picked ? t('new.photoFromListing') : t('new.photoHint')}</T>
            <Row style={{ flexWrap: 'wrap' }}>
              <Button small kind="ghost" label={t(photo ? 'new.photoChange' : 'new.photoPick')} onPress={pickPhoto} />
              {!!photo && <Button small kind="ghost" label={t('new.photoRemove')} onPress={() => { if (picked) setPicked(undefined); else setListingPhoto(undefined); }} />}
            </Row>
          </View>
        </Row>
      </View>
      <Row style={{ alignItems: 'flex-start' }}>
        <Field label={t('new.address')} value={f.address} onChangeText={set('address')} />
        <Field label={t('new.suburb')} value={f.suburb} onChangeText={set('suburb')} />
      </Row>
      <Row style={{ alignItems: 'flex-start' }}>
        {/* TODO: 네이티브 날짜/시간 선택기로 교체 */}
        <Field label={t('new.date')} value={f.date} onChangeText={set('date')} />
        <Field label={t('new.time')} value={f.time} onChangeText={set('time')} />
      </Row>
      {times.length > 1 && (
        <View style={{ gap: 6 }}>
          <T v="small" style={{ fontWeight: '600' }}>{t('new.times')}</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {times.map(x => {
              const on = f.date === x.date && f.time === x.time;
              return (
                <Pressable key={x.date + x.time} onPress={() => setF(p => ({ ...p, date: x.date, time: x.time }))} accessibilityState={{ selected: on }}
                  style={{ borderWidth: 1.5, borderColor: on ? C.primary : C.line, backgroundColor: on ? C.tint : C.surface, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 12 }}>
                  <T v="xs" style={{ color: on ? C.primary : C.fg, fontWeight: '600' }}>{`${formatDate(x.date, lang)} ${x.time}${x.end ? `–${x.end}` : ''}`}</T>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
      <Row style={{ alignItems: 'flex-start' }}>
        <Field label={t('new.rent')} value={f.rent} onChangeText={set('rent')} keyboardType="number-pad" />
        <Field label={t('new.agent')} value={f.agent} onChangeText={set('agent')} />
      </Row>

      <View style={{ gap: 8 }}>
        <T v="small" style={{ fontWeight: '600' }}>{t('new.ptype')}</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }} accessibilityRole="radiogroup">
          {PROPERTY_TYPES.map(p => (
            <Chip key={p} label={t(`ptype.${p}` as Key)} on={f.propertyType === p} onPress={() => {
              set('propertyType')(p);
              if (p === 'studio') setF(x => ({ ...x, bedrooms: 0 }));
              else if (f.propertyType === 'studio' && f.bedrooms === 0) setF(x => ({ ...x, bedrooms: 1 }));
            }} />
          ))}
        </View>
      </View>
      <Row style={{ alignItems: 'flex-start' }}>
        <Stepper label={t('new.beds')} value={f.bedrooms} onChange={set('bedrooms')} />
        <Stepper label={t('new.baths')} value={f.bathrooms} onChange={set('bathrooms')} min={1} />
        <Stepper label={t('new.parking')} value={f.parking} onChange={set('parking')} />
      </Row>

      <View style={{ gap: 8 }}>
        <T v="small" style={{ fontWeight: '600' }}>{t('new.tier')}</T>
        {TIERS.map(tier => {
          const on = f.tier === tier.id;
          return (
            <Pressable key={tier.id} onPress={() => set('tier')(tier.id)} accessibilityState={{ selected: on }}
              style={{ borderWidth: 1.5, borderColor: on ? C.primary : C.line, backgroundColor: on ? C.tint : C.surface, borderRadius: 12, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Row><T v="body" style={{ fontWeight: '600' }}>{t(`tier.${tier.id}` as Key)}</T>{tier.popular && <Pill label={t('tier.tag')} tone="blue" />}</Row>
                <T v="xs">{t(`tier.${tier.id}.desc` as Key)}</T>
              </View>
              <T v="title" style={{ fontSize: 17 }}>{money(tier.price + surchargeFor(f.bedrooms))}</T>
            </Pressable>
          );
        })}
      </View>

      {surchargeFor(f.bedrooms) > 0 && (
        <Callout icon={ICONS.home}>{t('new.surcharge', { n: f.bedrooms, amount: money(surchargeFor(f.bedrooms)) })}</Callout>
      )}

      <View style={{ gap: 8 }}>
        <T v="small" style={{ fontWeight: '600' }}>{t('new.prio')}</T>
        <T v="xs">{t('new.prioHint')}</T>
        {!allowsPriorities(f.tier) && (
          <Callout tone="amber" icon={ICONS.lock}>
            <T v="small">{t('new.prioLocked')}</T>
            <View style={{ marginTop: 6 }}><Button small kind="light" label={t('new.prioUpgrade')} onPress={() => set('tier')('standard')} /></View>
          </Callout>
        )}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, opacity: allowsPriorities(f.tier) ? 1 : 0.4 }} pointerEvents={allowsPriorities(f.tier) ? 'auto' : 'none'}>
          {PRIORITIES.map(p => {
            const on = allowsPriorities(f.tier) && f.priorities.includes(p);
            return <Chip key={p} small label={t(`prio.${p}` as Key)} on={on} onPress={() => set('priorities')(on ? f.priorities.filter(x => x !== p) : [...f.priorities, p])} />;
          })}
        </View>
      </View>
      <View style={{ gap: 8 }}>
        <T v="small" style={{ fontWeight: '600' }}>{st('prefTitle')}</T>
        <T v="xs">{st('prefHint')}</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Chip small label={st('prefAny')} on={!f.prefLang} onPress={() => set('prefLang')('')} />
          {SPOKEN.map(l => <Chip key={l} small label={SPOKEN_NATIVE[l]} on={f.prefLang === l} onPress={() => set('prefLang')(l)} />)}
        </View>
      </View>
      <Field label={t('new.notes')} placeholder={t('new.notesPh')} value={f.notes} onChangeText={set('notes')} multiline />
      <Checkbox checked={f.consent} onChange={set('consent')} label={t('new.consent')} />
      <Callout icon={ICONS.lock}>{t('new.payLater')}</Callout>
      <Button label={t('new.submit')} disabled={!valid || busy} onPress={submit} />
    </Screen>
  );
}

/**
 * PC 웹 전용: 북마크바로 끌어다 놓는 'Inspecto로 보내기' 버튼.
 * javascript: 주소는 React가 막기 때문에 화면에 그린 뒤 직접 넣습니다. 앱 안에서 눌러도 아무 일도 안 해요.
 */
function BookmarkButton({ label }: { label: string }) {
  const ref = useRef<HTMLAnchorElement | null>(null);
  useEffect(() => { ref.current?.setAttribute('href', bookmarkletCode(window.location.origin)); }, []);
  return createElement('a', {
    ref,
    href: '#',
    draggable: true,
    title: label,
    onClick: (e: { preventDefault: () => void }) => e.preventDefault(),
    style: {
      alignSelf: 'flex-start', display: 'inline-block', padding: '8px 14px', borderRadius: 999, cursor: 'grab',
      background: C.primary, color: '#fff', fontWeight: 600, fontSize: 14, textDecoration: 'none', fontFamily: F.semibold,
    },
  }, '⇪ ' + label);
}
