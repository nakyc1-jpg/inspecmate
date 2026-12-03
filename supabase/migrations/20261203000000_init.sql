-- Inspecmate 초기 스키마
-- Supabase 대시보드 > SQL Editor에 그대로 붙여넣고 Run 하거나, `supabase db push`로 적용합니다.
--
-- 원칙
-- * 금액·상태 전환은 앱이 직접 UPDATE 하지 못하게 막고, 아래 RPC 함수(security definer)와
--   서버 함수(supabase/functions)만 바꿀 수 있게 합니다.
-- * 결제 관련 값(payments, mate_payout_accounts)은 서버(service role)만 씁니다.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 가격표 (확정값: A$49 / 69 / 89, GST 포함). 앱이 보낸 금액은 믿지 않고 여기서 계산합니다.
-- ---------------------------------------------------------------------------
create table public.tiers (
  id text primary key,
  price_cents int not null check (price_cents > 0)
);
insert into public.tiers (id, price_cents) values ('basic', 4900), ('standard', 6900), ('premium', 8900);

-- 플랫폼 수수료 20%
create or replace function public.platform_fee_rate() returns numeric language sql immutable as $$ select 0.20::numeric $$;

-- ---------------------------------------------------------------------------
-- 프로필: 가입하면 자동 생성. 한 계정이 의뢰인과 Mate를 모두 할 수 있습니다.
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null default '',
  is_mate boolean not null default false,
  mate_bio text not null default '',
  mate_langs text not null default 'English',
  badges text[] not null default '{}',          -- 'id' | 'police' | 'abn' (운영자가 검증 후 부여)
  rating numeric(2,1) not null default 0,       -- 리뷰가 달리면 트리거가 갱신
  jobs_done int not null default 0,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data->>'full_name', ''), split_part(new.email, '@', 1)));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Mate 정산용 Stripe Connect 계정. 본인과 서버만 봅니다.
create table public.mate_payout_accounts (
  mate_id uuid primary key references public.profiles on delete cascade,
  stripe_account_id text not null unique,
  payouts_enabled boolean not null default false,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 의뢰
-- ---------------------------------------------------------------------------
create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles on delete cascade default auth.uid(),
  address text not null,
  suburb text not null,
  rent int not null default 0,
  inspect_date date not null,
  inspect_time text not null check (inspect_time ~ '^\d{2}:\d{2}$'),
  agent text not null default '',
  tier text not null references public.tiers,
  price_cents int not null default 0,           -- 트리거가 tiers에서 채움
  notes text not null default '',
  listing_url text,
  status text not null default 'open'
    check (status in ('open', 'assigned', 'checked_in', 'reported', 'completed', 'disputed', 'cancelled')),
  mate_id uuid references public.profiles,
  paid boolean not null default false,
  checkin_at timestamptz,
  checkin_note text,
  created_at timestamptz not null default now()
);
create index jobs_status_idx on public.jobs (status);
create index jobs_requester_idx on public.jobs (requester_id);
create index jobs_mate_idx on public.jobs (mate_id);

-- 새 의뢰는 항상 open, 미결제, Mate 없음. 금액은 서버 가격표 기준.
create or replace function public.jobs_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.requester_id := auth.uid();
  new.status := 'open';
  new.mate_id := null;
  new.paid := false;
  new.checkin_at := null;
  new.checkin_note := null;
  select price_cents into new.price_cents from public.tiers where id = new.tier;
  return new;
end $$;
create trigger jobs_before_insert before insert on public.jobs
  for each row execute function public.jobs_before_insert();

-- Mate 지원
create table public.applications (
  job_id uuid not null references public.jobs on delete cascade,
  mate_id uuid not null references public.profiles on delete cascade default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (job_id, mate_id)
);

-- 리포트 (사진은 Storage 'report-photos' 버킷의 경로)
create table public.reports (
  job_id uuid primary key references public.jobs on delete cascade,
  mate_id uuid not null references public.profiles,
  scores jsonb not null,
  notes jsonb not null default '{}',
  photos jsonb not null default '[]',           -- [{ "path": "<job_id>/<file>.jpg", "label": "Kitchen" }]
  summary text not null default '',
  app_link text not null default '',
  submitted_at timestamptz not null default now()
);

-- 리뷰
create table public.reviews (
  job_id uuid primary key references public.jobs on delete cascade,
  requester_id uuid not null references public.profiles,
  mate_id uuid not null references public.profiles,
  stars int not null check (stars between 1 and 5),
  body text not null default '',
  created_at timestamptz not null default now()
);

-- 결제 (Stripe). 서버만 씁니다.
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs on delete cascade,
  mate_id uuid not null references public.profiles,
  checkout_session_id text unique,
  payment_intent_id text,
  charge_id text,
  amount_cents int not null,
  fee_cents int not null,
  payout_cents int not null,
  status text not null default 'pending'
    check (status in ('pending', 'held', 'release_pending', 'released', 'refunded', 'expired')),
  transfer_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index payments_job_idx on public.payments (job_id);
-- 한 의뢰에 '보관 중 이상' 결제는 하나만
create unique index payments_one_paid_per_job on public.payments (job_id)
  where status in ('held', 'release_pending', 'released');

-- ---------------------------------------------------------------------------
-- 권한 (Row Level Security)
-- ---------------------------------------------------------------------------
alter table public.tiers enable row level security;
alter table public.profiles enable row level security;
alter table public.mate_payout_accounts enable row level security;
alter table public.jobs enable row level security;
alter table public.applications enable row level security;
alter table public.reports enable row level security;
alter table public.reviews enable row level security;
alter table public.payments enable row level security;

create policy "tiers readable" on public.tiers for select using (true);

create policy "profiles readable by signed-in users" on public.profiles for select to authenticated using (true);
create policy "update own profile" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
-- 평점·배지·Mate 여부는 본인이 못 바꾸게 컬럼 단위로 제한
revoke update on public.profiles from authenticated, anon;
grant update (full_name, mate_bio, mate_langs) on public.profiles to authenticated;

create policy "own payout account" on public.mate_payout_accounts for select to authenticated using (mate_id = auth.uid());

-- 의뢰 조회: 내 의뢰, 내가 맡은 의뢰, 그리고 Mate는 모집 중인 의뢰
create policy "jobs readable" on public.jobs for select to authenticated using (
  requester_id = auth.uid()
  or mate_id = auth.uid()
  or (status = 'open' and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_mate))
);
create policy "create own job" on public.jobs for insert to authenticated with check (true); -- 값은 트리거가 강제
revoke update, delete on public.jobs from authenticated, anon;

create policy "applications readable" on public.applications for select to authenticated using (
  mate_id = auth.uid() or exists (select 1 from public.jobs j where j.id = job_id and j.requester_id = auth.uid())
);
create policy "mates apply to open jobs" on public.applications for insert to authenticated with check (
  mate_id = auth.uid()
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_mate)
  and exists (select 1 from public.jobs j where j.id = job_id and j.status = 'open' and j.requester_id <> auth.uid())
);
create policy "withdraw own application" on public.applications for delete to authenticated using (mate_id = auth.uid());

create policy "reports readable" on public.reports for select to authenticated using (
  mate_id = auth.uid() or exists (select 1 from public.jobs j where j.id = job_id and j.requester_id = auth.uid())
);

create policy "reviews readable" on public.reviews for select to authenticated using (true);

create policy "payments readable by requester" on public.payments for select to authenticated using (
  exists (select 1 from public.jobs j where j.id = job_id and j.requester_id = auth.uid())
);

-- ---------------------------------------------------------------------------
-- 상태 전환 RPC. 앱은 supabase.rpc('<이름>', {...})로 호출합니다.
-- 결제 확정(지급)은 돈이 움직이므로 서버 함수 release-payment에서만 합니다.
-- ---------------------------------------------------------------------------
create or replace function public.cancel_job(p_job uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.jobs set status = 'cancelled'
  where id = p_job and requester_id = auth.uid() and status = 'open' and not paid;
  if not found then raise exception 'job cannot be cancelled'; end if;
end $$;

create or replace function public.check_in(p_job uuid, p_note text) returns void
language plpgsql security definer set search_path = public as $$
begin
  -- TODO: 기기 좌표를 받아 매물 좌표와 100m 이내인지 검증
  update public.jobs set status = 'checked_in', checkin_at = now(), checkin_note = left(coalesce(p_note, ''), 200)
  where id = p_job and mate_id = auth.uid() and status = 'assigned' and paid;
  if not found then raise exception 'cannot check in'; end if;
end $$;

create or replace function public.submit_report(
  p_job uuid, p_scores jsonb, p_notes jsonb, p_photos jsonb, p_summary text, p_app_link text
) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.jobs where id = p_job and mate_id = auth.uid() and status = 'checked_in') then
    raise exception 'cannot submit report';
  end if;
  insert into public.reports (job_id, mate_id, scores, notes, photos, summary, app_link)
  values (p_job, auth.uid(), p_scores, coalesce(p_notes, '{}'), coalesce(p_photos, '[]'), coalesce(p_summary, ''), coalesce(p_app_link, ''));
  update public.jobs set status = 'reported' where id = p_job;
end $$;

create or replace function public.dispute_job(p_job uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.jobs set status = 'disputed' where id = p_job and requester_id = auth.uid() and status = 'reported';
  if not found then raise exception 'cannot dispute'; end if;
end $$;

create or replace function public.leave_review(p_job uuid, p_stars int, p_body text) returns void
language plpgsql security definer set search_path = public as $$
declare v_mate uuid;
begin
  select mate_id into v_mate from public.jobs where id = p_job and requester_id = auth.uid() and status = 'completed';
  if v_mate is null then raise exception 'cannot review'; end if;
  insert into public.reviews (job_id, requester_id, mate_id, stars, body)
  values (p_job, auth.uid(), v_mate, p_stars, left(coalesce(p_body, ''), 2000));
  update public.profiles p set
    rating = (select round(avg(stars)::numeric, 1) from public.reviews where mate_id = v_mate)
  where p.id = v_mate;
end $$;

-- 결제 확정 시(서버 함수에서 호출) Mate 완료 건수 증가
create or replace function public.bump_jobs_done() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'completed' and old.status <> 'completed' and new.mate_id is not null then
    update public.profiles set jobs_done = jobs_done + 1 where id = new.mate_id;
  end if;
  return new;
end $$;
create trigger jobs_completed after update of status on public.jobs
  for each row execute function public.bump_jobs_done();

revoke execute on function public.cancel_job, public.check_in, public.submit_report, public.dispute_job, public.leave_review from anon, public;
grant execute on function public.cancel_job, public.check_in, public.submit_report, public.dispute_job, public.leave_review to authenticated;

-- ---------------------------------------------------------------------------
-- 사진 저장소 (비공개 버킷). 경로 규칙: <job_id>/<파일명>
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public) values ('report-photos', 'report-photos', false)
on conflict (id) do nothing;

create policy "assigned mate uploads report photos" on storage.objects for insert to authenticated with check (
  bucket_id = 'report-photos'
  and exists (select 1 from public.jobs j
              where j.id::text = (storage.foldername(name))[1] and j.mate_id = auth.uid() and j.status = 'checked_in')
);
create policy "requester and mate view report photos" on storage.objects for select to authenticated using (
  bucket_id = 'report-photos'
  and exists (select 1 from public.jobs j
              where j.id::text = (storage.foldername(name))[1] and (j.mate_id = auth.uid() or j.requester_id = auth.uid()))
);

-- ---------------------------------------------------------------------------
-- 실시간 갱신: 의뢰 상태·지원자가 바뀌면 앱이 바로 다시 불러옵니다.
-- ---------------------------------------------------------------------------
alter publication supabase_realtime add table public.jobs, public.applications;
