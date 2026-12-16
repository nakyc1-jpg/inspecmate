-- 큰 집 추가 요금 + 금액 올리기(부스트) (2026-12-16 YC 결정)
-- Supabase 대시보드 > SQL Editor에 붙여넣고 Run 하세요. 여러 번 실행해도 괜찮아요.
-- 먼저 필요한 것: 체크리스트 SQL(bedrooms 열), 묶음권 SQL(credits), 가까운 Mate 알림 SQL(mate_areas)
--
-- 1) 큰 집 추가 요금: 의뢰를 등록할 때 침실 수로 자동 계산 (침실 4개 +A$15, 5개 이상 +A$25)
--    → 일반 가격처럼 Mate 80% / Inspecto 20%
-- 2) 부스트: 의뢰를 올리고 1시간 동안 지원한 Mate가 없으면 의뢰인이 +A$10 또는 +A$20을 올릴 수 있어요.
--    → 올린 금액은 100% Mate에게. 올리면 20km 안의 Mate에게 "금액이 올랐어요" 알림을 다시 보내요.
-- 3) 묶음권 쿠폰은 기본 가격만 대신해요. 추가 요금·부스트가 있으면 그 금액만 카드로 결제해요.
-- 4) 신규 가입 10% 할인은 기본 가격에만 적용돼요(추가 요금·부스트는 할인 없음).

-- ---------------------------------------------------------------------------
-- 열 추가
-- ---------------------------------------------------------------------------
alter table public.jobs add column if not exists surcharge_cents int not null default 0;
alter table public.jobs add column if not exists boost_cents int not null default 0;
alter table public.jobs add column if not exists boosted_at timestamptz;

-- 결제 기록: extra_cents = 이 결제에 들어간 추가 요금 + 부스트,
-- 묶음권 쿠폰 + 카드(추가 금액)로 예약한 건은 카드 결제를 extra_* 열에 따로 기록해요.
alter table public.payments add column if not exists extra_cents int not null default 0;
alter table public.payments add column if not exists boost_cents int not null default 0;
alter table public.payments add column if not exists extra_payout_cents int not null default 0;
alter table public.payments add column if not exists extra_payment_intent_id text;
alter table public.payments add column if not exists extra_charge_id text;
alter table public.payments add column if not exists extra_transfer_id text;

-- ---------------------------------------------------------------------------
-- 금액 설정
-- ---------------------------------------------------------------------------
create or replace function public.large_home_surcharge(p_bedrooms int) returns int
language sql immutable as $$
  select case when coalesce(p_bedrooms, 0) >= 5 then 2500 when coalesce(p_bedrooms, 0) = 4 then 1500 else 0 end
$$;
-- 부스트로 고를 수 있는 금액(합계)과 기다리는 시간, 다시 알리는 거리
create or replace function public.boost_options() returns int[] language sql immutable as $$ select array[1000, 2000] $$;
create or replace function public.boost_wait() returns interval language sql immutable as $$ select interval '1 hour' $$;
create or replace function public.job_alert_boost_km() returns numeric language sql immutable as $$ select 20::numeric $$;

-- 의뢰인이 내는 금액(할인 전), Mate가 받는 금액
create or replace function public.job_total_cents(j public.jobs) returns int
language sql stable as $$ select j.price_cents + coalesce(j.surcharge_cents, 0) + coalesce(j.boost_cents, 0) $$;
create or replace function public.job_payout_cents(j public.jobs) returns int
language sql stable security definer set search_path = public as $$
  select (round((j.price_cents + coalesce(j.surcharge_cents, 0)) * (1 - public.platform_fee_rate())) + coalesce(j.boost_cents, 0))::int
$$;

-- 새 의뢰: 추가 요금은 서버가 계산, 부스트는 0에서 시작 (앱이 보낸 값은 무시)
create or replace function public.jobs_price_extras() returns trigger
language plpgsql set search_path = public as $$
begin
  new.surcharge_cents := public.large_home_surcharge(new.bedrooms);
  new.boost_cents := 0;
  new.boosted_at := null;
  return new;
end $$;
drop trigger if exists jobs_price_extras on public.jobs;
create trigger jobs_price_extras before insert on public.jobs
  for each row execute function public.jobs_price_extras();

-- 알림 문구의 금액 = Mate가 받는 금액 (추가 요금·부스트 포함)
create or replace function public.job_args(j public.jobs) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'address', j.address || ', ' || j.suburb,
    'suburb', j.suburb,
    'when', to_char(j.inspect_date, 'DD/MM') || ' ' || j.inspect_time,
    'price', 'A$' || (public.job_payout_cents(j) / 100.0)::numeric(10, 2)
  )
$$;
revoke execute on function public.job_args from anon, authenticated, public;

-- ---------------------------------------------------------------------------
-- 묶음권 쿠폰 예약: 추가 요금·부스트가 있는 의뢰는 카드 결제(create-checkout)로 가야 해요.
-- ---------------------------------------------------------------------------
create or replace function public.book_with_credit(p_job uuid, p_mate uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  j public.jobs;
  c public.credits;
  b public.bundles;
  v_payout int;
begin
  select * into j from public.jobs where id = p_job and requester_id = auth.uid() for update;
  if j.id is null then raise exception 'Job not found'; end if;
  if j.status <> 'open' or j.paid then raise exception 'This job is no longer open'; end if;
  if coalesce(j.surcharge_cents, 0) + coalesce(j.boost_cents, 0) > 0 then
    raise exception 'EXTRA_NEEDS_CARD: the large-home surcharge or boost is paid by card';
  end if;
  if not exists (select 1 from public.applications where job_id = p_job and mate_id = p_mate) then
    raise exception 'This Mate has not applied';
  end if;

  select * into c from public.credits
   where user_id = auth.uid() and tier = j.tier and status = 'available' and expires_at > now()
   order by expires_at limit 1
   for update skip locked;
  if c.id is null then raise exception 'No bundle credit available for this service'; end if;
  select * into b from public.bundles where id = c.bundle_id;

  v_payout := round(j.price_cents * (1 - public.platform_fee_rate()));
  update public.credits set status = 'used', job_id = p_job, used_at = now() where id = c.id;
  update public.jobs set status = 'assigned', mate_id = p_mate, paid = true where id = p_job;
  insert into public.payments (job_id, mate_id, payment_intent_id, charge_id, amount_cents, fee_cents, payout_cents,
                               status, coupon, discount_cents, credit_id)
  values (p_job, p_mate, b.payment_intent_id, b.charge_id, c.unit_cents, c.unit_cents - v_payout, v_payout,
          'held', 'credit', j.price_cents - c.unit_cents, c.id);
  delete from public.applications where job_id = p_job and mate_id <> p_mate;
end $$;
revoke execute on function public.book_with_credit(uuid, uuid) from anon, public;
grant execute on function public.book_with_credit(uuid, uuid) to authenticated;

-- 쿠폰 + 카드(추가 금액) 결제가 확인되면 웹훅이 불러요. 쿠폰을 쓰고 Mate를 배정해요.
-- 그 사이 쿠폰을 다른 데 썼거나 의뢰가 이미 배정됐으면 false → 웹훅이 카드 결제를 환불해요.
create or replace function public.book_credit_with_extra(p_session text, p_intent text, p_charge text) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  p public.payments;
  j public.jobs;
  c public.credits;
  b public.bundles;
begin
  select * into p from public.payments where checkout_session_id = p_session and coupon = 'credit' for update;
  if p.id is null then return false; end if;
  if p.status in ('held', 'release_pending', 'released') then return true; end if; -- 이미 처리됨
  select * into j from public.jobs where id = p.job_id for update;
  if j.id is null or j.status <> 'open' or j.paid then return false; end if;
  select * into c from public.credits where id = p.credit_id and status = 'available' and expires_at > now() for update;
  if c.id is null then return false; end if;
  select * into b from public.bundles where id = c.bundle_id;

  update public.credits set status = 'used', job_id = j.id, used_at = now() where id = c.id;
  update public.jobs set status = 'assigned', mate_id = p.mate_id, paid = true where id = j.id;
  update public.payments
     set status = 'held', payment_intent_id = b.payment_intent_id, charge_id = b.charge_id,
         extra_payment_intent_id = p_intent, extra_charge_id = p_charge, updated_at = now()
   where id = p.id;
  delete from public.applications where job_id = j.id and mate_id <> p.mate_id;
  return true;
end $$;
revoke execute on function public.book_credit_with_extra(text, text, text) from anon, authenticated, public;
grant execute on function public.book_credit_with_extra(text, text, text) to service_role;

-- ---------------------------------------------------------------------------
-- 부스트 (앱에서 호출): p_cents = 올린 뒤 부스트 합계 (1000 또는 2000)
-- ---------------------------------------------------------------------------
create or replace function public.boost_job(p_job uuid, p_cents int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  j public.jobs;
  r record;
  n int := 0;
  v_has_geo boolean;
  v_lang text;
  v_title text;
  v_body text;
  v_pay text;
  v_plus text;
  v_when text;
begin
  select * into j from public.jobs where id = p_job and requester_id = auth.uid() for update;
  if j.id is null then raise exception 'Job not found'; end if;
  if j.status <> 'open' or j.paid then raise exception 'This job is no longer open'; end if;
  if not (p_cents = any(public.boost_options())) or p_cents <= coalesce(j.boost_cents, 0) then
    raise exception 'Choose a higher boost';
  end if;
  if exists (select 1 from public.applications where job_id = j.id) then
    raise exception 'A Mate has already applied';
  end if;
  if now() < coalesce(j.boosted_at, j.created_at) + public.boost_wait() then
    raise exception 'BOOST_TOO_EARLY';
  end if;

  update public.jobs set boost_cents = p_cents, boosted_at = now(), alert_stage = 2, alert_sent_at = now()
   where id = j.id returning * into j;

  -- 20km 안의 Mate(주소를 지도에서 못 찾았으면 모두, 알림 위치를 안 정한 Mate 포함)에게 다시 알려요
  v_has_geo := j.lat is not null and j.lng is not null and coalesce(j.geo_precision, '') <> 'none';
  v_pay := 'A$' || (public.job_payout_cents(j) / 100.0)::numeric(10, 2);
  v_plus := 'A$' || (p_cents / 100);
  v_when := to_char(j.inspect_date, 'DD/MM') || ' ' || j.inspect_time;
  for r in
    select p.id, p.lang from public.profiles p
    left join public.mate_areas m on m.mate_id = p.id
    where p.is_mate and p.id <> j.requester_id and not coalesce(p.suspended, false)
      and exists (select 1 from public.push_tokens t where t.user_id = p.id)
      and (not v_has_geo or m.mate_id is null
           or public.distance_km(m.lat, m.lng, j.lat, j.lng) <= public.job_alert_boost_km())
  loop
    v_lang := coalesce(r.lang, 'en');
    if v_lang = 'ko' then
      v_title := format('금액이 %s 올랐어요', v_plus);
      v_body := format('%s · %s · 지금 %s 받을 수 있어요', j.suburb, v_when, v_pay);
    elsif v_lang = 'ja' then
      v_title := format('報酬が%sアップしました', v_plus);
      v_body := format('%s · %s · 今なら%s受け取れます', j.suburb, v_when, v_pay);
    elsif v_lang = 'zh' then
      v_title := format('报酬提高了 %s', v_plus);
      v_body := format('%s · %s · 现在可得 %s', j.suburb, v_when, v_pay);
    elsif v_lang = 'es' then
      v_title := format('¡El pago subió %s!', v_plus);
      v_body := format('%s · %s · Ahora ganas %s', j.suburb, v_when, v_pay);
    else
      v_title := format('Pay boosted by %s', v_plus);
      v_body := format('%s · %s · You''d now earn %s', j.suburb, v_when, v_pay);
    end if;
    insert into public.notifications (user_id, kind, job_id, title, body, url)
    values (r.id, 'job_boosted', j.id, v_title, v_body, '/task/' || j.id);
    n := n + 1;
  end loop;
  return jsonb_build_object('boost_cents', p_cents, 'sent', n);
end $$;
revoke execute on function public.boost_job(uuid, int) from anon, public;
grant execute on function public.boost_job(uuid, int) to authenticated;
