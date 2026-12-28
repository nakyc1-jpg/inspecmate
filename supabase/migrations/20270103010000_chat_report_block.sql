-- 채팅 신고·차단 (2026-12-28 YC): 앱스토어(가이드라인 1.2)와 Google Play(UGC 정책) 심사에 필요해요.
-- 만드는 것
-- * chat_reports: 메시지나 사람을 신고한 기록. 들어오면 관리자 메일(email_admins)로 알려요.
-- * user_blocks: 차단 기록. 차단하면 둘 다 그 채팅에 메시지를 못 보내고, 서로의 새 의뢰에 연결되지 않아요.
-- * 욕설 가리기: 심한 욕설은 저장할 때 ***로 바꿔요(5개 언어).
-- * 관리자: 신고 목록, 메시지 가리기, 계정 정지, 조치 없이 닫기
-- 진행 중인 예약은 차단해도 그대로 진행돼요(취소는 기존 예약 취소로). 이때는 관리자에게도 메일이 가요.
-- 실행: SQL Editor에 붙여넣고 Run. 여러 번 실행해도 안전해요. 먼저 supabase_admin_email_alerts.sql이 실행돼 있어야 해요.

-- ---------------------------------------------------------------------------
-- 1) 표
-- ---------------------------------------------------------------------------
create table if not exists public.user_blocks (
  blocker_id uuid not null references public.profiles on delete cascade,
  blocked_id uuid not null references public.profiles on delete cascade,
  job_id uuid references public.jobs on delete set null,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index if not exists user_blocks_blocked_idx on public.user_blocks (blocked_id, blocker_id);
alter table public.user_blocks enable row level security;
-- 앱은 아래 함수로만 써요(표를 직접 읽거나 쓰지 않음)
revoke all on public.user_blocks from anon, authenticated;
grant all on public.user_blocks to service_role;

create table if not exists public.chat_reports (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  reporter_id uuid not null references public.profiles on delete cascade,
  reported_id uuid references public.profiles on delete set null,
  job_id uuid references public.jobs on delete set null,
  message_id uuid references public.messages on delete set null,
  message_body text,          -- 신고할 때의 메시지 내용(나중에 가려도 남아요)
  message_image text,
  reason text not null check (reason in ('harassment', 'inappropriate', 'scam', 'offapp', 'spam', 'other')),
  details text not null default '' check (char_length(details) <= 1000),
  also_blocked boolean not null default false,
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  action text check (action in ('hidden', 'suspended', 'none')),
  admin_note text not null default '',
  resolved_at timestamptz,
  resolved_by uuid references public.profiles on delete set null
);
create index if not exists chat_reports_status_idx on public.chat_reports (status, created_at desc);
create index if not exists chat_reports_reported_idx on public.chat_reports (reported_id);
alter table public.chat_reports enable row level security;
revoke all on public.chat_reports from anon, authenticated;
grant all on public.chat_reports to service_role;

-- 가려진 메시지 표시용
alter table public.messages add column if not exists removed_at timestamptz;

-- ---------------------------------------------------------------------------
-- 2) 도우미
-- ---------------------------------------------------------------------------
-- 나와 이 사람 사이에 차단이 있는지(어느 쪽이든)
create or replace function public.blocked_with(p_other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p_other is not null and auth.uid() is not null and exists (
    select 1 from public.user_blocks
    where (blocker_id = auth.uid() and blocked_id = p_other) or (blocker_id = p_other and blocked_id = auth.uid())
  )
$$;
revoke execute on function public.blocked_with(uuid) from anon, public;
grant execute on function public.blocked_with(uuid) to authenticated;

create or replace function public.blocked_pair(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select a is not null and b is not null and exists (
    select 1 from public.user_blocks
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
  )
$$;
revoke execute on function public.blocked_pair(uuid, uuid) from anon, authenticated, public;

-- 이 의뢰 채팅의 상대(나는 의뢰인이거나 배정된 Mate여야 해요)
create or replace function public.chat_partner(p_job uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select case when j.requester_id = auth.uid() then j.mate_id when j.mate_id = auth.uid() then j.requester_id end
  from public.jobs j where j.id = p_job and j.mate_id is not null
$$;
revoke execute on function public.chat_partner(uuid) from anon, authenticated, public;

-- 심한 욕설 가리기 (가벼운 말까지 막지 않도록 심한 것만)
create or replace function public.mask_profanity(p text) returns text
language plpgsql immutable set search_path = public as $$
declare s text := coalesce(p, '');
begin
  -- 영어·스페인어(단어 단위)
  s := regexp_replace(s, '\m(f+u+c+k+\w*|motherf\w*|sh[i1]t(s|ty|head)?|c+u+n+t+s?|b[i1]tch(es|y)?|assholes?|bastards?|sluts?|whores?|retard(s|ed)?|fag(got)?s?|n[i1]gg(a|er)s?|dickheads?|wankers?|puta|putas|mierda|pendejos?|cabr[oó]n(es)?|joder|coño|gilipollas)\M', '***', 'gi');
  -- 한국어
  s := regexp_replace(s, '(씨발|씨빨|시발|씨바|씨팔|시팔|ㅅㅂ|ㅆㅂ|병신|븅신|ㅂㅅ|좆|존나|졸라|개새끼|개새기|개색기|개색히|미친놈|미친년|썅|닥쳐|꺼져|창녀|애미|느금)', '***', 'g');
  -- 일본어·중국어
  s := regexp_replace(s, '(死ね|しね|殺すぞ|ぶっ殺|クソ野郎|くそやろう|キチガイ|操你|肏|傻逼|傻B|他妈的|妈的|狗娘养|贱人|婊子|去死)', '***', 'g');
  return s;
end $$;

-- ---------------------------------------------------------------------------
-- 3) 메시지 저장 전: 차단 확인 + 욕설 가리기
--    (이름 순서대로 실행돼요: messages_block_check → messages_guard(연락처 가리기) → messages_zz_profanity)
-- ---------------------------------------------------------------------------
create or replace function public.messages_block_check() returns trigger
language plpgsql security definer set search_path = public as $$
declare j public.jobs; v_other uuid;
begin
  select * into j from public.jobs where id = new.job_id;
  v_other := case when coalesce(new.sender_id, auth.uid()) = j.requester_id then j.mate_id else j.requester_id end;
  if public.blocked_pair(coalesce(new.sender_id, auth.uid()), v_other) then
    raise exception 'CHAT_BLOCKED';
  end if;
  return new;
end $$;
revoke execute on function public.messages_block_check() from anon, authenticated, public;
drop trigger if exists messages_block_check on public.messages;
create trigger messages_block_check before insert on public.messages
  for each row execute function public.messages_block_check();

create or replace function public.messages_zz_profanity() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.body := public.mask_profanity(new.body);
  return new;
end $$;
revoke execute on function public.messages_zz_profanity() from anon, authenticated, public;
drop trigger if exists messages_zz_profanity on public.messages;
create trigger messages_zz_profanity before insert on public.messages
  for each row execute function public.messages_zz_profanity();

-- ---------------------------------------------------------------------------
-- 4) 차단한 사이: 새 의뢰를 서로 보지 않고, 지원도 못 하고, 새 의뢰 알림도 안 가요
-- ---------------------------------------------------------------------------
drop policy if exists "jobs readable" on public.jobs;
create policy "jobs readable" on public.jobs for select to authenticated using (
  requester_id = auth.uid()
  or mate_id = auth.uid()
  or (status = 'open' and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_mate)
      and not public.blocked_with(requester_id))
);

create or replace function public.applications_block_check() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.blocked_pair(new.mate_id, (select requester_id from public.jobs where id = new.job_id)) then
    raise exception 'You can''t apply to this request. / 이 의뢰에는 지원할 수 없어요.';
  end if;
  return new;
end $$;
revoke execute on function public.applications_block_check() from anon, authenticated, public;
drop trigger if exists applications_block_check on public.applications;
create trigger applications_block_check before insert on public.applications
  for each row execute function public.applications_block_check();

-- 새 의뢰·부스트 알림(푸시와 이메일 모두)을 차단한 사이에는 보내지 않아요
create or replace function public.notifications_skip_blocked() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.kind in ('new_job', 'job_boosted') and new.job_id is not null
     and public.blocked_pair(new.user_id, (select requester_id from public.jobs where id = new.job_id)) then
    return null;
  end if;
  return new;
end $$;
revoke execute on function public.notifications_skip_blocked() from anon, authenticated, public;
drop trigger if exists notifications_skip_blocked on public.notifications;
create trigger notifications_skip_blocked before insert on public.notifications
  for each row execute function public.notifications_skip_blocked();

-- ---------------------------------------------------------------------------
-- 5) 앱에서 부르는 함수
-- ---------------------------------------------------------------------------
-- 이 채팅의 차단 상태: i_blocked(내가 차단), blocked(어느 쪽이든)
create or replace function public.chat_block_state(p_job uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_other uuid := public.chat_partner(p_job);
begin
  if v_other is null then return jsonb_build_object('i_blocked', false, 'blocked', false); end if;
  return jsonb_build_object(
    'i_blocked', exists (select 1 from public.user_blocks where blocker_id = auth.uid() and blocked_id = v_other),
    'blocked', public.blocked_with(v_other));
end $$;
revoke execute on function public.chat_block_state(uuid) from anon, public;
grant execute on function public.chat_block_state(uuid) to authenticated;

create or replace function public.block_chat_partner(p_job uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_other uuid := public.chat_partner(p_job);
  j public.jobs;
  v_me text; v_them text;
begin
  if v_other is null then raise exception 'Not your chat'; end if;
  insert into public.user_blocks (blocker_id, blocked_id, job_id) values (auth.uid(), v_other, p_job)
  on conflict do nothing;
  if not found then return; end if;
  -- 아직 모집 중인 다른 의뢰에 걸린 지원은 빼요
  delete from public.applications a using public.jobs x
   where a.job_id = x.id and x.status = 'open' and not x.paid
     and ((x.requester_id = auth.uid() and a.mate_id = v_other) or (x.requester_id = v_other and a.mate_id = auth.uid()));
  -- 진행 중인 예약이면 관리자에게 알려요(예약은 그대로 진행)
  select * into j from public.jobs where id = p_job;
  if j.status in ('assigned', 'checked_in', 'reported', 'disputed') then
    select full_name into v_me from public.profiles where id = auth.uid();
    select full_name into v_them from public.profiles where id = v_other;
    perform public.email_admins(
      '진행 중인 예약에서 차단이 있었어요',
      array[
        '차단한 사람: ' || coalesce(nullif(v_me, ''), '-') || case when j.requester_id = auth.uid() then ' (의뢰인)' else ' (Mate)' end,
        '차단된 사람: ' || coalesce(nullif(v_them, ''), '-'),
        '주소: ' || coalesce(j.address || ', ' || j.suburb, '-'),
        '인스펙션: ' || coalesce(j.inspect_date::text, '-') || ' ' || coalesce(left(j.inspect_time::text, 5), ''),
        '예약은 그대로 진행되고, 두 사람은 채팅을 못 해요. 필요하면 양쪽에 연락해 주세요.'
      ],
      '/admin-reports');
  end if;
end $$;
revoke execute on function public.block_chat_partner(uuid) from anon, public;
grant execute on function public.block_chat_partner(uuid) to authenticated;

create or replace function public.unblock_chat_partner(p_job uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_other uuid := public.chat_partner(p_job);
begin
  if v_other is null then raise exception 'Not your chat'; end if;
  delete from public.user_blocks where blocker_id = auth.uid() and blocked_id = v_other;
end $$;
revoke execute on function public.unblock_chat_partner(uuid) from anon, public;
grant execute on function public.unblock_chat_partner(uuid) to authenticated;

-- 신고: 메시지 하나(p_message) 또는 사람(p_message = null)
create or replace function public.report_chat(p_job uuid, p_message uuid, p_reason text, p_details text, p_block boolean)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_other uuid := public.chat_partner(p_job);
  m public.messages;
  v_id uuid;
begin
  if v_other is null then raise exception 'Not your chat'; end if;
  if (select count(*) from public.chat_reports where reporter_id = auth.uid() and created_at > now() - interval '1 day') >= 20 then
    raise exception 'Too many reports today. Please email hello@inspectorentals.com.au';
  end if;
  if p_message is not null then
    select * into m from public.messages where id = p_message and job_id = p_job and sender_id = v_other;
    if m.id is null then raise exception 'Message not found'; end if;
  end if;
  insert into public.chat_reports (reporter_id, reported_id, job_id, message_id, message_body, message_image, reason, details, also_blocked)
  values (auth.uid(), v_other, p_job, m.id, m.body, m.image_path, p_reason, left(btrim(coalesce(p_details, '')), 1000), coalesce(p_block, false))
  returning id into v_id;
  if coalesce(p_block, false) then
    insert into public.user_blocks (blocker_id, blocked_id, job_id) values (auth.uid(), v_other, p_job) on conflict do nothing;
    delete from public.applications a using public.jobs x
     where a.job_id = x.id and x.status = 'open' and not x.paid
       and ((x.requester_id = auth.uid() and a.mate_id = v_other) or (x.requester_id = v_other and a.mate_id = auth.uid()));
  end if;
  return v_id;
end $$;
revoke execute on function public.report_chat(uuid, uuid, text, text, boolean) from anon, public;
grant execute on function public.report_chat(uuid, uuid, text, text, boolean) to authenticated;

-- 신고가 들어오면 관리자 메일
create or replace function public.chat_reports_email_admin() returns trigger
language plpgsql security definer set search_path = public as $$
declare j public.jobs; v_from text; v_to text; v_prior int;
begin
  select * into j from public.jobs where id = new.job_id;
  select full_name into v_from from public.profiles where id = new.reporter_id;
  select full_name into v_to from public.profiles where id = new.reported_id;
  select count(*) into v_prior from public.chat_reports where reported_id = new.reported_id and id <> new.id;
  perform public.email_admins(
    '채팅 신고 (24시간 안에 확인해 주세요)',
    array[
      '이유: ' || case new.reason
        when 'harassment' then '욕설·괴롭힘·위협'
        when 'inappropriate' then '음란하거나 불쾌한 내용'
        when 'scam' then '사기·금전 요구'
        when 'offapp' then '앱 밖 거래 유도'
        when 'spam' then '스팸·광고'
        else '기타' end,
      '신고한 사람: ' || coalesce(nullif(v_from, ''), '-') || case when j.requester_id = new.reporter_id then ' (의뢰인)' else ' (Mate)' end,
      '신고된 사람: ' || coalesce(nullif(v_to, ''), '-') || case when v_prior > 0 then ' · 이전 신고 ' || v_prior || '건' else '' end,
      '메시지: ' || coalesce(nullif(new.message_body, ''), case when new.message_image is not null then '(사진)' else '(사람 신고)' end),
      '자세한 내용: ' || coalesce(nullif(new.details, ''), '-'),
      case when new.also_blocked then '신고한 사람이 상대를 차단했어요.' else '차단은 하지 않았어요.' end
    ],
    '/admin-reports');
  return new;
exception when others then
  raise warning 'chat report admin email failed: %', sqlerrm;
  return new;
end $$;
revoke execute on function public.chat_reports_email_admin() from anon, authenticated, public;
drop trigger if exists chat_reports_email_admin on public.chat_reports;
create trigger chat_reports_email_admin after insert on public.chat_reports
  for each row execute function public.chat_reports_email_admin();

-- ---------------------------------------------------------------------------
-- 6) 관리자
-- ---------------------------------------------------------------------------
create or replace function public.admin_chat_reports(p_limit int default 300)
returns table (
  id uuid, created_at timestamptz, status text, action text, reason text, details text, admin_note text, resolved_at timestamptz,
  also_blocked boolean, message_id uuid, message_body text, has_image boolean, message_removed boolean,
  job_id uuid, job_address text, job_status text,
  reporter_id uuid, reporter_name text, reporter_email text, reporter_is_client boolean,
  reported_id uuid, reported_name text, reported_email text, reported_suspended boolean, reported_total int
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  return query
    select r.id, r.created_at, r.status, r.action, r.reason, r.details, r.admin_note, r.resolved_at,
           r.also_blocked, r.message_id, coalesce(r.message_body, ''), r.message_image is not null, msg.removed_at is not null,
           r.job_id, coalesce(j.address || ', ' || j.suburb, ''), coalesce(j.status, ''),
           r.reporter_id, coalesce(p1.full_name, ''), coalesce(u1.email, '')::text, j.requester_id = r.reporter_id,
           r.reported_id, coalesce(p2.full_name, ''), coalesce(u2.email, '')::text, coalesce(p2.suspended, false),
           (count(*) over (partition by r.reported_id))::int
    from public.chat_reports r
    left join public.jobs j on j.id = r.job_id
    left join public.messages msg on msg.id = r.message_id
    left join public.profiles p1 on p1.id = r.reporter_id
    left join auth.users u1 on u1.id = r.reporter_id
    left join public.profiles p2 on p2.id = r.reported_id
    left join auth.users u2 on u2.id = r.reported_id
    order by (r.status = 'open') desc, r.created_at desc
    limit greatest(1, least(coalesce(p_limit, 300), 1000));
end $$;
revoke execute on function public.admin_chat_reports(int) from anon, public;
grant execute on function public.admin_chat_reports(int) to authenticated;

-- p_action: 'hidden'(메시지 가리기) / 'suspended'(계정 정지 + 메시지 가리기) / 'none'(조치 없이 닫기)
create or replace function public.admin_resolve_chat_report(p_report uuid, p_action text, p_note text)
returns void
language plpgsql security definer set search_path = public as $$
declare r public.chat_reports;
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  if p_action not in ('hidden', 'suspended', 'none') then raise exception 'bad action'; end if;
  select * into r from public.chat_reports where id = p_report for update;
  if r.id is null then raise exception 'Report not found'; end if;
  if p_action in ('hidden', 'suspended') and r.message_id is not null then
    update public.messages set body = '[message removed]', image_path = null, removed_at = now()
     where id = r.message_id and removed_at is null;
  end if;
  if p_action = 'suspended' and r.reported_id is not null then
    if r.reported_id = auth.uid() then raise exception 'You cannot suspend yourself'; end if;
    update public.profiles set suspended = true where id = r.reported_id;
  end if;
  update public.chat_reports
     set status = case when p_action = 'none' then 'dismissed' else 'resolved' end,
         action = p_action, admin_note = left(coalesce(p_note, ''), 1000), resolved_at = now(), resolved_by = auth.uid()
   where id = r.id;
end $$;
revoke execute on function public.admin_resolve_chat_report(uuid, text, text) from anon, public;
grant execute on function public.admin_resolve_chat_report(uuid, text, text) to authenticated;

select 'chat report & block ready' as result;
