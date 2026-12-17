-- 의뢰 신청서 개선 + 의뢰 수정 (2026-12-17 YC 요청)
-- Supabase 대시보드 > SQL Editor에 붙여넣고 Run 하세요. 여러 번 실행해도 괜찮아요.
-- 먼저 필요한 것: Mate 언어 SQL(pref_lang), 체크리스트 SQL(bedrooms 등), 큰 집 추가 요금 SQL(surcharge_cents)
--
-- 1) Mate 언어를 여러 개 고를 수 있어요: jobs.pref_lang에 'ko,ja' 처럼 쉼표로 저장 (예전 한 개 값도 그대로 맞아요)
-- 2) 거주 인원(선택): jobs.adults(성인), jobs.children(아이). 비워 두면 입력 안 함
-- 3) 의뢰 수정 update_job: 의뢰인 본인만
--    - Mate 선택 전(open): 모든 칸을 고칠 수 있어요. 서비스·침실 수를 바꾸면 금액을 다시 계산해요.
--    - 결제 뒤(assigned): 주소·서비스 등급·침실 수는 못 바꿔요(금액·매물이 달라지므로 → 취소 후 새로 신청).
--      날짜·시간, 요청사항, 꼭 확인할 것, 인원 등은 고칠 수 있어요.
--    - Mate가 체크인한 뒤(checked_in)부터는 못 고쳐요.
--    - 고치면 담당 Mate(결제 뒤) 또는 지원한 Mate들(결제 전)에게 알림이 가요.

-- ---------------------------------------------------------------------------
-- 1) Mate 언어 여러 개
-- ---------------------------------------------------------------------------
alter table public.jobs drop constraint if exists jobs_pref_lang_chk;
alter table public.jobs add constraint jobs_pref_lang_chk
  check (pref_lang is null or pref_lang ~ '^(en|ko|ja|zh|es)(,(en|ko|ja|zh|es))*$');

-- ---------------------------------------------------------------------------
-- 2) 거주 인원 + 마지막으로 고친 시각
-- ---------------------------------------------------------------------------
alter table public.jobs add column if not exists adults smallint;
alter table public.jobs add column if not exists children smallint;
alter table public.jobs add column if not exists edited_at timestamptz;
do $$ begin
  alter table public.jobs add constraint jobs_occupants_chk
    check ((adults is null or adults between 0 and 10) and (children is null or children between 0 and 10));
exception when duplicate_object then null; end $$;

-- 새 의뢰는 '고친 적 없음'에서 시작
create or replace function public.jobs_edit_reset() returns trigger
language plpgsql set search_path = public as $$
begin
  new.edited_at := null;
  return new;
end $$;
drop trigger if exists jobs_edit_reset on public.jobs;
create trigger jobs_edit_reset before insert on public.jobs
  for each row execute function public.jobs_edit_reset();

-- ---------------------------------------------------------------------------
-- 3) 의뢰 수정 (앱에서 호출). p = 바꿀 칸만 담은 jsonb
--    칸 이름: address suburb rent inspect_date inspect_time agent tier notes property_type
--            bedrooms bathrooms parking priorities pref_lang adults children
-- ---------------------------------------------------------------------------
create or replace function public.update_job(p_job uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  j public.jobs;
  n public.jobs;
  v_paid boolean;
  v_today date := (now() at time zone 'Australia/Brisbane')::date;
  v_when_changed boolean;
  v_lang text;
  v_title text;
  v_body text;
  v_when text;
  r record;
  sent int := 0;
begin
  select * into j from public.jobs where id = p_job and requester_id = auth.uid() for update;
  if j.id is null then raise exception 'Job not found'; end if;
  if j.status not in ('open', 'assigned') then raise exception 'EDIT_LOCKED: this request can no longer be changed'; end if;
  v_paid := j.paid or j.status = 'assigned';

  n := j;
  if p ? 'address' then n.address := btrim(p->>'address'); end if;
  if p ? 'suburb' then n.suburb := btrim(p->>'suburb'); end if;
  if p ? 'rent' then n.rent := greatest(0, coalesce((p->>'rent')::int, 0)); end if;
  if p ? 'inspect_date' then n.inspect_date := (p->>'inspect_date')::date; end if;
  if p ? 'inspect_time' then n.inspect_time := p->>'inspect_time'; end if;
  if p ? 'agent' then n.agent := coalesce(p->>'agent', ''); end if;
  if p ? 'tier' then n.tier := p->>'tier'; end if;
  if p ? 'notes' then n.notes := left(coalesce(p->>'notes', ''), 2000); end if;
  if p ? 'property_type' then n.property_type := nullif(p->>'property_type', ''); end if;
  if p ? 'bedrooms' then n.bedrooms := (p->>'bedrooms')::smallint; end if;
  if p ? 'bathrooms' then n.bathrooms := (p->>'bathrooms')::smallint; end if;
  if p ? 'parking' then n.parking := (p->>'parking')::smallint; end if;
  if p ? 'priorities' then
    n.priorities := coalesce((select array_agg(x) from jsonb_array_elements_text(p->'priorities') x), '{}');
  end if;
  if p ? 'pref_lang' then n.pref_lang := nullif(p->>'pref_lang', ''); end if;
  if p ? 'adults' then n.adults := nullif((p->>'adults')::smallint, 0); end if;
  if p ? 'children' then n.children := nullif((p->>'children')::smallint, 0); end if;

  if n.address = '' or n.suburb = '' then raise exception 'Address and suburb are required'; end if;
  if n.inspect_date is distinct from j.inspect_date and n.inspect_date < v_today then
    raise exception 'The inspection date is in the past';
  end if;
  if not exists (select 1 from public.tiers where id = n.tier) then raise exception 'Unknown service'; end if;
  if n.tier = 'basic' then n.priorities := '{}'; end if;  -- Basic은 '꼭 확인할 것' 없음

  -- 결제 뒤에는 금액·매물이 바뀌는 칸은 그대로
  if v_paid and (n.address is distinct from j.address or n.suburb is distinct from j.suburb
                 or n.tier is distinct from j.tier
                 or public.large_home_surcharge(n.bedrooms) <> coalesce(j.surcharge_cents, 0)) then
    raise exception 'EDIT_PAID_FIELD: address, service and bedrooms cannot change after payment';
  end if;

  -- 결제 전: 서비스·침실 수가 바뀌면 금액 다시 계산, 주소가 바뀌면 지도 좌표를 다시 찾게 비움
  if not v_paid then
    select price_cents into n.price_cents from public.tiers where id = n.tier;
    n.surcharge_cents := public.large_home_surcharge(n.bedrooms);
    if n.address is distinct from j.address or n.suburb is distinct from j.suburb then
      n.lat := null; n.lng := null; n.geo_precision := null;
    end if;
  end if;

  update public.jobs set
    address = n.address, suburb = n.suburb, rent = n.rent, inspect_date = n.inspect_date, inspect_time = n.inspect_time,
    agent = n.agent, tier = n.tier, notes = n.notes, property_type = n.property_type, bedrooms = n.bedrooms,
    bathrooms = n.bathrooms, parking = n.parking, priorities = n.priorities, pref_lang = n.pref_lang,
    adults = n.adults, children = n.children, price_cents = n.price_cents, surcharge_cents = n.surcharge_cents,
    lat = n.lat, lng = n.lng, geo_precision = n.geo_precision, edited_at = now()
  where id = j.id;

  -- 알림: 결제 뒤 = 담당 Mate, 결제 전 = 지원한 Mate들
  v_when_changed := n.inspect_date is distinct from j.inspect_date or n.inspect_time is distinct from j.inspect_time;
  v_when := to_char(n.inspect_date, 'DD/MM') || ' ' || n.inspect_time;
  for r in
    select p2.id, p2.lang from public.profiles p2
    where (v_paid and p2.id = j.mate_id)
       or (not v_paid and p2.id in (select a.mate_id from public.applications a where a.job_id = j.id))
  loop
    v_lang := coalesce(r.lang, 'en');
    if v_lang = 'ko' then
      v_title := '의뢰 내용이 바뀌었어요';
      v_body := case when v_when_changed then format('%s · 새 일정 %s. 바뀐 내용을 확인해 주세요.', n.suburb, v_when)
                     else format('%s · 의뢰인이 내용을 고쳤어요. 확인해 주세요.', n.suburb) end;
    elsif v_lang = 'ja' then
      v_title := '依頼内容が変更されました';
      v_body := case when v_when_changed then format('%s · 新しい日時 %s。変更内容を確認してください。', n.suburb, v_when)
                     else format('%s · 依頼者が内容を変更しました。確認してください。', n.suburb) end;
    elsif v_lang = 'zh' then
      v_title := '委托内容有变动';
      v_body := case when v_when_changed then format('%s · 新时间 %s。请查看变动内容。', n.suburb, v_when)
                     else format('%s · 委托人修改了内容，请查看。', n.suburb) end;
    elsif v_lang = 'es' then
      v_title := 'La solicitud cambió';
      v_body := case when v_when_changed then format('%s · Nueva fecha %s. Revisa los cambios.', n.suburb, v_when)
                     else format('%s · El cliente cambió la solicitud. Revísala.', n.suburb) end;
    else
      v_title := 'Request updated';
      v_body := case when v_when_changed then format('%s · New time %s. Check what changed.', n.suburb, v_when)
                     else format('%s · The client updated the request. Take a look.', n.suburb) end;
    end if;
    insert into public.notifications (user_id, kind, job_id, title, body, url)
    values (r.id, 'job_updated', j.id, v_title, v_body, '/task/' || j.id);
    sent := sent + 1;
  end loop;

  return jsonb_build_object('notified', sent);
end $$;
revoke execute on function public.update_job(uuid, jsonb) from anon, public;
grant execute on function public.update_job(uuid, jsonb) to authenticated;

-- 관리자 '매칭 대기' 화면의 언어 칸은 그대로 pref_lang 글자를 돌려줘요('ko,ja'). 앱이 나눠서 보여줘요.
