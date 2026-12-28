-- Mate 등급별 운영 수수료 (2026-12-28 YC 결정)
-- Supabase 대시보드 > SQL Editor에 붙여넣고 Run 해 주세요. 여러 번 실행해도 괜찮아요.
-- supabase_mate_reliability.sql(노쇼 기록) 다음에 실행해야 해요.
--
-- 등급 (완료 건수 = profiles.jobs_done, 별점 = profiles.rating)
--   시작     누구나                 수수료 20%   (Mate 80%)
--   실버     완료 10건+, 별점 4.7+   수수료 18%   (Mate 82%)
--   골드     완료 30건+, 별점 4.8+   수수료 15%   (Mate 85%)
--   플래티넘 완료 50건+, 별점 4.8+   수수료 12.5% (Mate 87.5%)
--   최근 90일 안에 노쇼 기록(관리자가 지우지 않은 것)이 있으면 시작 등급 (Top Mate 배지와 같은 기준)
--
-- 한 의뢰의 수수료는 언제 정해지나요?
--   1) Mate가 지원할 때 그때 등급의 수수료를 지원서에 적어 둬요 (화면에 보여 준 예상 수익).
--   2) 의뢰인이 결제할 때 "지원할 때 수수료"와 "지금 수수료" 중 낮은 쪽으로 결제 기록에 고정해요.
--      → Mate가 받는 돈은 지원할 때 본 금액보다 적어지지 않아요.
--   3) 그 뒤 지급·부분 환불·촬영 거부·24시간 이내 취소 보상은 모두 고정된 금액에서 계산해요.
--   큰 집 추가 요금도 같은 수수료, 부스트는 지금처럼 100% Mate.
--   할인(신규 쿠폰·묶음권 10%)은 Inspecto 몫에서 부담해요. 플래티넘 + 할인이어도 Mate 몫(87.5%)이
--   의뢰인이 낸 돈(90%)보다 작아서 송금은 항상 원 결제 안에서 가능해요.

-- 1) 등급 계산
create or replace function public.fee_tier_rate(p_tier text) returns numeric language sql immutable as $$
  select case p_tier when 'platinum' then 0.125 when 'gold' then 0.15 when 'silver' then 0.18 else 0.20 end::numeric
$$;

create or replace function public.mate_fee_tier(p_mate uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((
    select case
      when p.last_no_show_at is not null and p.last_no_show_at > now() - interval '90 days' then 'start'
      when p.jobs_done >= 50 and coalesce(p.rating, 0) >= 4.8 then 'platinum'
      when p.jobs_done >= 30 and coalesce(p.rating, 0) >= 4.8 then 'gold'
      when p.jobs_done >= 10 and coalesce(p.rating, 0) >= 4.7 then 'silver'
      else 'start' end
    from public.profiles p where p.id = p_mate), 'start')
$$;

create or replace function public.mate_fee_rate(p_mate uuid) returns numeric
language sql stable security definer set search_path = public as $$
  select public.fee_tier_rate(public.mate_fee_tier(p_mate))
$$;
revoke execute on function public.mate_fee_tier(uuid) from anon, authenticated, public;
revoke execute on function public.mate_fee_rate(uuid) from anon, authenticated, public;
grant execute on function public.mate_fee_tier(uuid) to service_role;
grant execute on function public.mate_fee_rate(uuid) to service_role;

-- 2) 지원할 때 수수료 적어 두기 (앱이 보낸 값은 무시하고 서버가 정해요)
alter table public.applications add column if not exists fee_rate numeric(5, 4);
create or replace function public.applications_fee_rate() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    new.fee_rate := old.fee_rate;
  else
    new.fee_rate := public.mate_fee_rate(new.mate_id);
  end if;
  return new;
end $$;
revoke execute on function public.applications_fee_rate() from anon, authenticated, public;
drop trigger if exists applications_fee_rate on public.applications;
create trigger applications_fee_rate before insert or update on public.applications
  for each row execute function public.applications_fee_rate();

-- 3) 결제할 때 고정되는 수수료
alter table public.payments add column if not exists fee_rate numeric(5, 4);

create or replace function public.booking_fee_rate(p_job uuid, p_mate uuid) returns numeric
language sql stable security definer set search_path = public as $$
  select least(
    coalesce((select a.fee_rate from public.applications a where a.job_id = p_job and a.mate_id = p_mate), public.platform_fee_rate()),
    public.mate_fee_rate(p_mate))
$$;
revoke execute on function public.booking_fee_rate(uuid, uuid) from anon, authenticated, public;
grant execute on function public.booking_fee_rate(uuid, uuid) to service_role;

-- 4) Mate 몫 (create-checkout과 같은 방식: 기본·추가 요금을 따로 반올림 + 부스트 100%)
create or replace function public.job_payout_cents(j public.jobs, p_rate numeric) returns int
language sql stable as $$
  select (round(j.price_cents * (1 - p_rate)) + round(coalesce(j.surcharge_cents, 0) * (1 - p_rate)) + coalesce(j.boost_cents, 0))::int
$$;
revoke execute on function public.job_payout_cents(public.jobs, numeric) from anon, authenticated, public;

-- 5) 묶음권 쿠폰 예약: 고정 수수료로 계산
create or replace function public.book_with_credit(p_job uuid, p_mate uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  j public.jobs;
  c public.credits;
  b public.bundles;
  v_rate numeric;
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

  v_rate := public.booking_fee_rate(p_job, p_mate);
  -- 묶음권 1장 값(90%)보다 많이 보낼 수는 없어요 (등급 수수료는 최저 12.5%라 실제로는 생기지 않아요)
  v_payout := least(round(j.price_cents * (1 - v_rate)), c.unit_cents);
  update public.credits set status = 'used', job_id = p_job, used_at = now() where id = c.id;
  update public.jobs set status = 'assigned', mate_id = p_mate, paid = true where id = p_job;
  insert into public.payments (job_id, mate_id, payment_intent_id, charge_id, amount_cents, fee_cents, payout_cents,
                               status, coupon, discount_cents, credit_id, fee_rate)
  values (p_job, p_mate, b.payment_intent_id, b.charge_id, c.unit_cents, c.unit_cents - v_payout, v_payout,
          'held', 'credit', j.price_cents - c.unit_cents, c.id, v_rate);
  delete from public.applications where job_id = p_job and mate_id <> p_mate;
end $$;
revoke execute on function public.book_with_credit(uuid, uuid) from anon, public;
grant execute on function public.book_with_credit(uuid, uuid) to authenticated;

-- 6) 새 의뢰 알림: 받는 Mate의 등급으로 예상 수익을 적어요
create or replace function public.job_alert_round(p_job uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  j public.jobs;
  a jsonb;
  r record;
  n int := 0;
  v_has_geo boolean;
begin
  select * into j from public.jobs where id = p_job for update;
  if j.id is null or j.status <> 'open' or j.alert_stage >= 2 then
    return jsonb_build_object('stage', coalesce(j.alert_stage, -1), 'sent', 0);
  end if;
  v_has_geo := j.lat is not null and j.lng is not null and coalesce(j.geo_precision, '') <> 'none';
  a := public.job_args(j);

  if j.alert_stage = 0 then
    for r in
      select p.id, case when v_has_geo and m.mate_id is not null then public.distance_km(m.lat, m.lng, j.lat, j.lng) end as km
      from public.profiles p
      left join public.mate_areas m on m.mate_id = p.id
      where p.is_mate and p.id <> j.requester_id
        and not coalesce(p.suspended, false)
        and (not v_has_geo  -- 주소를 못 찾았으면 모두에게
             or (m.mate_id is not null and public.distance_km(m.lat, m.lng, j.lat, j.lng) <= public.job_alert_near_km()))
    loop
      perform public.notify(r.id, 'new_job', j.id, '/task/' || j.id,
        a || jsonb_build_object('price', 'A$' || (public.job_payout_cents(j, public.mate_fee_rate(r.id)) / 100.0)::numeric(10, 2))
          || case when r.km is not null then jsonb_build_object('suburb', j.suburb || ' (' || round(r.km::numeric, 1) || ' km)') else '{}' end);
      n := n + 1;
    end loop;
    update public.jobs set alert_stage = case when v_has_geo then 1 else 2 end, alert_sent_at = now() where id = j.id;
    return jsonb_build_object('stage', case when v_has_geo then 1 else 2 end, 'sent', n);
  end if;

  -- 2단계: 30분 지났고 지원자가 없을 때만
  if j.alert_sent_at > now() - public.job_alert_expand_after()
     or exists (select 1 from public.applications x where x.job_id = j.id) then
    if exists (select 1 from public.applications x where x.job_id = j.id) then
      update public.jobs set alert_stage = 2 where id = j.id;  -- 지원자가 생겼으면 넓힐 필요 없음
    end if;
    return jsonb_build_object('stage', j.alert_stage, 'sent', 0);
  end if;

  for r in
    select p.id, case when m.mate_id is not null then public.distance_km(m.lat, m.lng, j.lat, j.lng) end as km
    from public.profiles p
    left join public.mate_areas m on m.mate_id = p.id
    where p.is_mate and p.id <> j.requester_id
      and not coalesce(p.suspended, false)
      and (m.mate_id is null  -- 알림 위치를 아직 안 정한 Mate
           or public.distance_km(m.lat, m.lng, j.lat, j.lng) > public.job_alert_near_km()
              and public.distance_km(m.lat, m.lng, j.lat, j.lng) <= public.job_alert_far_km())
  loop
    perform public.notify(r.id, 'new_job', j.id, '/task/' || j.id,
      a || jsonb_build_object('price', 'A$' || (public.job_payout_cents(j, public.mate_fee_rate(r.id)) / 100.0)::numeric(10, 2))
        || case when r.km is not null then jsonb_build_object('suburb', j.suburb || ' (' || round(r.km::numeric, 1) || ' km)') else '{}' end);
    n := n + 1;
  end loop;
  update public.jobs set alert_stage = 2, alert_sent_at = now() where id = j.id;
  return jsonb_build_object('stage', 2, 'sent', n);
end $$;
revoke execute on function public.job_alert_round(uuid) from public, anon, authenticated;
grant execute on function public.job_alert_round(uuid) to service_role;

-- 7) 부스트 알림: 받는 Mate의 등급으로 예상 수익을 적어요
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
  v_plus := 'A$' || (p_cents / 100);
  v_when := to_char(j.inspect_date, 'DD/MM') || ' ' || j.inspect_time;
  for r in
    select p.id, p.lang from public.profiles p
    left join public.mate_areas m on m.mate_id = p.id
    where p.is_mate and p.id <> j.requester_id and not coalesce(p.suspended, false)
      and (not v_has_geo or m.mate_id is null
           or public.distance_km(m.lat, m.lng, j.lat, j.lng) <= public.job_alert_boost_km())
  loop
    v_pay := 'A$' || (public.job_payout_cents(j, public.mate_fee_rate(r.id)) / 100.0)::numeric(10, 2);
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

-- 8) Mate 본인: 내 등급 + 의뢰별 고정 수수료 (앱의 수익 화면·예상 수익)
create or replace function public.my_fee_info() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'tier', public.mate_fee_tier(auth.uid()),
    'rate', public.mate_fee_rate(auth.uid()),
    'done', coalesce((select jobs_done from public.profiles where id = auth.uid()), 0),
    'rating', coalesce((select rating from public.profiles where id = auth.uid()), 0),
    'no_show_until', (select case when last_no_show_at > now() - interval '90 days' then last_no_show_at + interval '90 days' end
                        from public.profiles where id = auth.uid()),
    -- 결제된 의뢰는 결제 때 고정된 수수료(이 SQL 전 결제는 20%), 아직이면 지원할 때 수수료
    'jobs', coalesce((
      select jsonb_object_agg(x.job_id, x.rate) from (
        select p.job_id, coalesce(p.fee_rate, public.platform_fee_rate()) as rate
          from public.payments p where p.mate_id = auth.uid()
        union all
        select a.job_id, a.fee_rate from public.applications a
         where a.mate_id = auth.uid() and a.fee_rate is not null
           and not exists (select 1 from public.payments p2 where p2.job_id = a.job_id and p2.mate_id = auth.uid())
      ) x), '{}'::jsonb)
  )
$$;
revoke execute on function public.my_fee_info() from anon, public;
grant execute on function public.my_fee_info() to authenticated;

select 'mate fee tiers ready' as result;
