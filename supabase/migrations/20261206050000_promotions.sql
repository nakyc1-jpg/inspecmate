-- 할인: 3회 묶음권(10% 할인, 1년 유효) + 신규 가입 10% 쿠폰(첫 예약 1회)
-- Supabase 대시보드 > SQL Editor에 붙여넣고 Run 하세요. 여러 번 실행해도 괜찮습니다.
--
-- 돈의 흐름 (할인은 모두 플랫폼 수수료에서 부담)
-- * Mate는 언제나 원래 가격의 80%를 받습니다. (A$49 → 39.20, A$69 → 55.20, A$89 → 71.20)
-- * 묶음권: 같은 등급 3회를 10% 할인된 값으로 미리 결제 (예: Standard 3회 A$207 → A$186.30).
--   쿠폰 1장의 값 = 묶음 금액 ÷ 3 (A$62.10). 사용할 때 결제 없이 바로 배정되고,
--   리포트 확정 시 그 묶음 결제(charge)에서 Mate에게 80%를 보냅니다. 플랫폼 몫은 10%.
-- * 신규 쿠폰: 첫 예약을 카드로 결제할 때 자동으로 10% 할인. 묶음권 구매·쿠폰 결제와는 중복 안 됨.
-- * 묶음권 쿠폰은 같은 등급 의뢰에만 쓸 수 있고, 산 날로부터 1년 안에 예약해야 합니다.

-- ---------------------------------------------------------------------------
-- 할인 비율
-- ---------------------------------------------------------------------------
create or replace function public.bundle_discount_rate() returns numeric language sql immutable as $$ select 0.10::numeric $$;
create or replace function public.welcome_discount_rate() returns numeric language sql immutable as $$ select 0.10::numeric $$;

-- ---------------------------------------------------------------------------
-- 묶음권 구매 기록 (서버만 씀)
-- ---------------------------------------------------------------------------
create table if not exists public.bundles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  tier text not null references public.tiers,
  quantity int not null default 3 check (quantity > 0),
  amount_cents int not null,            -- 실제 결제 금액 (할인 후 합계)
  unit_cents int not null,              -- 쿠폰 1장 값 = amount_cents / quantity
  checkout_session_id text unique,
  payment_intent_id text,
  charge_id text,
  status text not null default 'pending' check (status in ('pending', 'paid', 'refunded', 'expired')),
  paid_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists bundles_user_idx on public.bundles (user_id);

-- 묶음권 쿠폰 (1장 = 인스펙션 1회)
create table if not exists public.credits (
  id uuid primary key default gen_random_uuid(),
  bundle_id uuid not null references public.bundles on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  tier text not null references public.tiers,
  unit_cents int not null,
  status text not null default 'available' check (status in ('available', 'used', 'refunded')),
  job_id uuid references public.jobs on delete set null,
  used_at timestamptz,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists credits_user_idx on public.credits (user_id, status);

-- 결제 기록에 할인 정보 추가
alter table public.payments add column if not exists coupon text check (coupon in ('welcome', 'credit'));
alter table public.payments add column if not exists discount_cents int not null default 0;
alter table public.payments add column if not exists credit_id uuid references public.credits on delete set null;

alter table public.bundles enable row level security;
alter table public.credits enable row level security;
drop policy if exists "own bundles" on public.bundles;
create policy "own bundles" on public.bundles for select to authenticated using (user_id = auth.uid());
drop policy if exists "own credits" on public.credits;
create policy "own credits" on public.credits for select to authenticated using (user_id = auth.uid());

grant all on public.bundles, public.credits to service_role;
grant select on public.bundles, public.credits to authenticated;

-- ---------------------------------------------------------------------------
-- 신규 쿠폰 대상인지: 지금까지 결제된 예약(카드·묶음권 모두)이 한 번도 없으면 대상.
-- 전액 환불된 예약(refunded)은 세지 않으므로, Mate 미방문 등으로 환불되면 쿠폰을 다시 쓸 수 있어요.
-- p_job: 지금 결제하려는 의뢰 (같은 사용자가 다른 의뢰로 동시에 쿠폰 결제를 여는 것을 막음)
-- 앱에서는 인자 없이 호출하면 로그인한 본인 기준으로 답합니다.
-- ---------------------------------------------------------------------------
create or replace function public.welcome_eligible(p_user uuid default null, p_job uuid default null) returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (
    select 1 from public.payments p join public.jobs j on j.id = p.job_id
    where j.requester_id = coalesce(auth.uid(), p_user)
      and (p.status in ('held', 'release_pending', 'released')
           or (p.status = 'pending' and p.coupon = 'welcome' and p.created_at > now() - interval '31 minutes'
               and p.job_id is distinct from p_job))
  ) and coalesce(auth.uid(), p_user) is not null
$$;
revoke execute on function public.welcome_eligible(uuid, uuid) from anon, public;
grant execute on function public.welcome_eligible(uuid, uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 묶음권 결제 확인(웹훅에서 호출): 상태를 paid로 바꾸고 쿠폰 3장 발급. 두 번 불려도 한 번만 발급.
-- ---------------------------------------------------------------------------
create or replace function public.fulfil_bundle(p_bundle uuid, p_payment_intent text, p_charge text) returns boolean
language plpgsql security definer set search_path = public as $$
declare b public.bundles;
begin
  update public.bundles
     set status = 'paid', paid_at = now(), expires_at = now() + interval '1 year',
         payment_intent_id = p_payment_intent, charge_id = p_charge
   where id = p_bundle and status = 'pending'
  returning * into b;
  if b.id is null then return false; end if;
  insert into public.credits (bundle_id, user_id, tier, unit_cents, expires_at)
  select b.id, b.user_id, b.tier, b.unit_cents, b.expires_at from generate_series(1, b.quantity);
  return true;
end $$;
revoke execute on function public.fulfil_bundle(uuid, text, text) from anon, authenticated, public;
grant execute on function public.fulfil_bundle(uuid, text, text) to service_role;

-- ---------------------------------------------------------------------------
-- 묶음권 쿠폰으로 예약 (앱에서 호출). 결제창 없이 바로 Mate 배정.
-- 같은 등급의 사용 가능한 쿠폰 중 유효기간이 가장 먼저 끝나는 것을 씁니다.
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

-- ---------------------------------------------------------------------------
-- 운영자용: 쿠폰으로 예약한 의뢰가 Mate 미방문·중개인 취소 등으로 취소될 때 쿠폰 돌려주기.
-- SQL Editor에서:  select public.admin_restore_credit('<의뢰 id>');
-- 의뢰는 cancelled, 결제 기록은 refunded가 되고 쿠폰은 다시 사용 가능(유효기간이 지났으면 30일 연장).
-- ---------------------------------------------------------------------------
create or replace function public.admin_restore_credit(p_job uuid) returns void
language plpgsql security definer set search_path = public as $$
declare p public.payments;
begin
  select * into p from public.payments where job_id = p_job and coupon = 'credit' and status in ('held', 'release_pending');
  if p.id is null then raise exception 'No unreleased credit booking for this job'; end if;
  update public.payments set status = 'refunded', updated_at = now() where id = p.id;
  update public.credits set status = 'available', job_id = null, used_at = null,
         expires_at = greatest(expires_at, now() + interval '30 days')
   where id = p.credit_id;
  update public.jobs set status = 'cancelled' where id = p_job;
end $$;
revoke execute on function public.admin_restore_credit(uuid) from anon, authenticated, public;
