-- Mate 노쇼·취소 조치 + 약속 지킴률 (2026-12-25 YC)
-- supabase_cancel_reasons.sql 다음에 실행해 주세요. 여러 번 실행해도 괜찮아요.
-- Supabase 대시보드 > SQL Editor에 붙여넣고 Run 해 주세요. 함수 배포는 필요 없어요.
--
-- 규칙 (최근 90일, 관리자가 지운 기록은 빼고)
--   노쇼 = 벌점 1, 인스펙션 24시간 안 Mate 취소 = 벌점 0.5, 그보다 일찍 취소 = 벌점 0 (약속 지킴률에는 들어가요)
--   벌점 1 이상(또는 0.5) → 경고 알림
--   벌점 2 이상 → 14일 동안 새 의뢰 지원 못 함
--   벌점 3 이상 → 계정 정지 (관리자가 확인 후 풀 수 있어요)
-- 약속 지킴률 = 완료 건수 / (완료 건수 + 노쇼·Mate 취소 건수). Mate 카드에 보여요.

-- 1) 모두에게 보이는 Mate 정보 (약속 지킴률·Top Mate 배지 계산용)
alter table public.profiles add column if not exists broken_count int not null default 0;
alter table public.profiles add column if not exists last_no_show_at timestamptz;
-- 본인·앱이 지원 버튼을 막을 때 쓰는 값
alter table public.profiles add column if not exists apply_blocked_until timestamptz;

-- 2) 기록 표 (관리자 함수·Mate 본인 함수로만 읽어요)
create table if not exists public.mate_strikes (
  job_id uuid primary key references public.jobs(id) on delete cascade,
  mate_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('no_show', 'late_cancel', 'cancel')),
  points numeric(3, 1) not null,
  created_at timestamptz not null default now(),
  cleared_at timestamptz,
  cleared_by uuid,
  clear_note text check (clear_note is null or char_length(clear_note) <= 300)
);
create index if not exists mate_strikes_mate_idx on public.mate_strikes (mate_id, created_at desc);
alter table public.mate_strikes enable row level security;
revoke all on public.mate_strikes from anon, authenticated;

-- 3) Mate 한 명의 상태 다시 계산. p_notify = 새 기록이 생겼을 때만 알림·조치
create or replace function public.apply_mate_strikes(p_mate uuid, p_notify boolean default false) returns numeric
language plpgsql security definer set search_path = public as $$
declare
  v_pts numeric;
  v_lang text;
  v_title text;
  v_body text;
  v_kind text;
  v_until timestamptz;
begin
  update public.profiles p set
    broken_count = (select count(*) from public.mate_strikes s where s.mate_id = p_mate and s.cleared_at is null),
    last_no_show_at = (select max(created_at) from public.mate_strikes s where s.mate_id = p_mate and s.cleared_at is null and s.kind = 'no_show')
  where p.id = p_mate;

  select coalesce(sum(points), 0) into v_pts from public.mate_strikes
  where mate_id = p_mate and cleared_at is null and created_at > now() - interval '90 days';

  if not p_notify then
    -- 기록을 지웠을 때: 벌점이 2 아래로 내려가면 지원 제한을 풀어요 (계정 정지는 관리자가 따로 풀어요)
    if v_pts < 2 then update public.profiles set apply_blocked_until = null where id = p_mate and apply_blocked_until > now(); end if;
    return v_pts;
  end if;
  if v_pts <= 0 then return v_pts; end if;

  select coalesce(lang, 'en') into v_lang from public.profiles where id = p_mate;
  if v_pts >= 3 then
    v_kind := 'mate_suspended';
    update public.profiles set suspended = true where id = p_mate;
  elsif v_pts >= 2 then
    v_kind := 'mate_restricted';
    v_until := now() + interval '14 days';
    update public.profiles set apply_blocked_until = greatest(coalesce(apply_blocked_until, now()), v_until) where id = p_mate;
  else
    v_kind := 'mate_warning';
  end if;

  case v_kind
    when 'mate_warning' then
      case v_lang
        when 'ko' then v_title := '약속을 지키지 못한 기록이 생겼어요';
          v_body := '노쇼나 늦은 취소가 쌓이면 지원이 제한될 수 있어요. 최근 90일 벌점이 2가 되면 14일 동안 지원할 수 없어요.';
        when 'ja' then v_title := '約束を守れなかった記録がつきました';
          v_body := 'ノーショーや直前キャンセルが続くと応募が制限されます。直近90日のペナルティが2になると14日間応募できません。';
        when 'zh' then v_title := '你有一条未守约记录';
          v_body := '未到场或临时取消多了会被限制申请。最近90天扣分达到2，将有14天不能申请。';
        when 'es' then v_title := 'Tienes un registro de incumplimiento';
          v_body := 'Si se acumulan ausencias o cancelaciones tardías, se limitarán tus postulaciones. Con 2 puntos en 90 días no podrás postularte durante 14 días.';
        else v_title := 'A missed booking was recorded';
          v_body := 'No-shows and late cancellations add up. With 2 points in 90 days you can’t apply for jobs for 14 days.';
      end case;
    when 'mate_restricted' then
      case v_lang
        when 'ko' then v_title := '14일 동안 지원할 수 없어요';
          v_body := '최근 90일 동안 노쇼·늦은 취소가 쌓여서 14일 동안 새 의뢰에 지원할 수 없어요. 이미 맡은 일감은 그대로 해 주세요.';
        when 'ja' then v_title := '14日間応募できません';
          v_body := '直近90日間のノーショー・直前キャンセルにより、14日間は新しい依頼に応募できません。担当中の依頼はそのまま進めてください。';
        when 'zh' then v_title := '14天内不能申请';
          v_body := '最近90天内未到场或临时取消较多，14天内不能申请新委托。已接的任务请照常完成。';
        when 'es' then v_title := 'No puedes postularte durante 14 días';
          v_body := 'Por ausencias o cancelaciones tardías en los últimos 90 días, no puedes postularte a trabajos nuevos durante 14 días. Sigue con los que ya tienes.';
        else v_title := 'You can’t apply for 14 days';
          v_body := 'Because of no-shows or late cancellations in the last 90 days, you can’t apply for new jobs for 14 days. Please still do the jobs you already have.';
      end case;
    else
      case v_lang
        when 'ko' then v_title := '계정이 정지됐어요';
          v_body := '최근 90일 동안 약속을 여러 번 지키지 못해서 계정이 정지됐어요. hello@inspectorentals.com.au 로 문의해 주세요.';
        when 'ja' then v_title := 'アカウントが停止されました';
          v_body := '直近90日間に約束を守れないことが続いたため、アカウントを停止しました。hello@inspectorentals.com.au までご連絡ください。';
        when 'zh' then v_title := '账号已被暂停';
          v_body := '最近90天内多次未守约，账号已被暂停。请联系 hello@inspectorentals.com.au。';
        when 'es' then v_title := 'Tu cuenta fue suspendida';
          v_body := 'Por varios incumplimientos en los últimos 90 días, tu cuenta fue suspendida. Escríbenos a hello@inspectorentals.com.au.';
        else v_title := 'Your account is suspended';
          v_body := 'Your account is suspended after several missed bookings in the last 90 days. Please contact hello@inspectorentals.com.au.';
      end case;
  end case;
  insert into public.notifications (user_id, kind, title, body, url) values (p_mate, v_kind, v_title, v_body, '/jobs');
  return v_pts;
end $$;
revoke execute on function public.apply_mate_strikes(uuid, boolean) from anon, authenticated, public;

-- 4) 예약이 노쇼·Mate 취소로 끝나면 자동으로 기록 (cancel-booking 함수가 상태를 바꿔요)
create or replace function public.on_mate_strike() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_start timestamptz;
  v_kind text;
  v_pts numeric;
begin
  if new.status <> 'cancelled' or old.status = 'cancelled' or new.mate_id is null then return new; end if;
  if new.cancel_reason is distinct from 'no_show' and new.cancel_reason is distinct from 'mate' then return new; end if;
  if new.cancel_reason = 'no_show' then
    v_kind := 'no_show'; v_pts := 1;
  else
    v_start := (new.inspect_date + coalesce(nullif(new.inspect_time::text, ''), '00:00')::time) at time zone 'Australia/Brisbane';
    if v_start - coalesce(new.cancelled_at, now()) < interval '24 hours' then v_kind := 'late_cancel'; v_pts := 0.5;
    else v_kind := 'cancel'; v_pts := 0; end if;
  end if;
  insert into public.mate_strikes (job_id, mate_id, kind, points) values (new.id, new.mate_id, v_kind, v_pts)
  on conflict (job_id) do nothing;
  if found then perform public.apply_mate_strikes(new.mate_id, v_pts > 0); end if;
  return new;
end $$;
revoke execute on function public.on_mate_strike() from anon, authenticated, public;
drop trigger if exists jobs_mate_strike on public.jobs;
create trigger jobs_mate_strike after update of status on public.jobs
  for each row execute function public.on_mate_strike();

-- 5) 지원 제한 중이면 지원 막기
create or replace function public.block_apply_restricted() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_until timestamptz;
begin
  select apply_blocked_until into v_until from public.profiles where id = new.mate_id;
  if v_until is not null and v_until > now() then
    raise exception 'APPLY_BLOCKED %', to_char(v_until at time zone 'Australia/Brisbane', 'YYYY-MM-DD');
  end if;
  return new;
end $$;
revoke execute on function public.block_apply_restricted() from anon, authenticated, public;
drop trigger if exists applications_block_restricted on public.applications;
create trigger applications_block_restricted before insert on public.applications
  for each row execute function public.block_apply_restricted();

-- 6) Mate 본인: 내 기록 요약
drop function if exists public.my_reliability();
create or replace function public.my_reliability()
returns table (points numeric, no_shows int, late_cancels int, blocked_until timestamptz, suspended boolean)
language sql stable security definer set search_path = public as $$
  select
    coalesce((select sum(s.points) from public.mate_strikes s where s.mate_id = auth.uid() and s.cleared_at is null and s.created_at > now() - interval '90 days'), 0),
    (select count(*)::int from public.mate_strikes s where s.mate_id = auth.uid() and s.cleared_at is null and s.created_at > now() - interval '90 days' and s.kind = 'no_show'),
    (select count(*)::int from public.mate_strikes s where s.mate_id = auth.uid() and s.cleared_at is null and s.created_at > now() - interval '90 days' and s.kind = 'late_cancel'),
    (select case when p.apply_blocked_until > now() then p.apply_blocked_until end from public.profiles p where p.id = auth.uid()),
    (select coalesce(p.suspended, false) from public.profiles p where p.id = auth.uid());
$$;
revoke execute on function public.my_reliability() from anon, public;
grant execute on function public.my_reliability() to authenticated;

-- 7) 관리자: 기록 지우기 (Mate 잘못이 아니었을 때, 예: 중개인이 갑자기 취소)
create or replace function public.admin_clear_strike(p_job uuid, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare v_mate uuid;
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  update public.mate_strikes set cleared_at = now(), cleared_by = auth.uid(), clear_note = nullif(left(btrim(coalesce(p_note, '')), 300), '')
  where job_id = p_job and cleared_at is null
  returning mate_id into v_mate;
  if v_mate is null then raise exception 'no strike to clear'; end if;
  perform public.apply_mate_strikes(v_mate, false);
end $$;
revoke execute on function public.admin_clear_strike(uuid, text) from anon, public;
grant execute on function public.admin_clear_strike(uuid, text) to authenticated;

-- 8) 관리자 취소 내역에 벌점 칸 추가
drop function if exists public.admin_cancellations(int);
create or replace function public.admin_cancellations(p_days int default 90)
returns table (
  id uuid, cancelled_at timestamptz, address text, suburb text, inspect_date date, inspect_time text,
  tier text, price_cents int, reason text, why text, note text,
  requester_name text, mate_name text, pay_status text, amount_cents int, payout_cents int,
  strike_kind text, strike_points numeric, strike_cleared boolean, mate_points_90 numeric
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  return query
    select j.id, coalesce(j.cancelled_at, f.created_at, j.created_at), j.address, j.suburb, j.inspect_date, j.inspect_time::text,
           j.tier, j.price_cents, coalesce(j.cancel_reason, 'client_open'), f.why, f.note,
           coalesce(rp.full_name, ''), coalesce(mp.full_name, ''),
           p.status, p.amount_cents, p.payout_cents,
           s.kind, s.points, (s.cleared_at is not null),
           case when s.mate_id is not null then
             (select coalesce(sum(x.points), 0) from public.mate_strikes x
               where x.mate_id = s.mate_id and x.cleared_at is null and x.created_at > now() - interval '90 days')
           end
    from public.jobs j
    left join public.cancel_feedback f on f.job_id = j.id
    left join public.mate_strikes s on s.job_id = j.id
    left join public.profiles rp on rp.id = j.requester_id
    left join public.profiles mp on mp.id = j.mate_id
    left join lateral (
      select x.status, x.amount_cents, x.payout_cents from public.payments x
      where x.job_id = j.id order by x.created_at desc limit 1
    ) p on true
    where j.status = 'cancelled'
      and coalesce(j.cancelled_at, f.created_at, j.created_at) >= now() - make_interval(days => greatest(1, least(coalesce(p_days, 90), 365)))
    order by 2 desc
    limit 500;
end $$;
revoke execute on function public.admin_cancellations(int) from anon, public;
grant execute on function public.admin_cancellations(int) to authenticated;

-- 확인: 아래가 "Success"면 끝
select 'mate reliability ready' as result;
