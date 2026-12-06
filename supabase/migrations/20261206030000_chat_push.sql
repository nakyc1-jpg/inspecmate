-- 채팅 + 푸시 알림
-- Supabase 대시보드 > SQL Editor에 그대로 붙여넣고 Run 합니다. (init, grants SQL을 먼저 실행한 프로젝트 기준)
--
-- 만드는 것
-- * messages: 의뢰인 ↔ 배정된 Mate 1:1 채팅 (실시간)
-- * push_tokens: 휴대폰별 Expo 푸시 토큰
-- * notifications: 보낸 알림 기록. 행이 추가되면 Expo 푸시 서버로 바로 보냅니다(pg_net).
-- * profiles.lang: 알림 언어(en/ko). 앱에서 언어를 바꾸면 저장됩니다.
-- * 의뢰 등록·지원·배정·체크인·리포트·확정·문제 신고·취소·새 메시지 때 알림을 만드는 트리거
--
-- 알림 발송이 실패해도 원래 동작(지원, 결제 확정 등)은 절대 실패하지 않게 되어 있습니다.

create extension if not exists pg_net with schema extensions;

-- ---------------------------------------------------------------------------
-- 알림 언어
-- ---------------------------------------------------------------------------
alter table public.profiles add column if not exists lang text not null default 'en' check (lang in ('en', 'ko'));
grant update (lang) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- 채팅
-- ---------------------------------------------------------------------------
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs on delete cascade,
  sender_id uuid not null references public.profiles default auth.uid(),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index messages_job_idx on public.messages (job_id, created_at);

-- 채팅 가능한 사람: 결제가 끝나 Mate가 배정된 의뢰의 의뢰인과 그 Mate
create or replace function public.is_chat_member(p_job uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.jobs j
    where j.id = p_job and j.mate_id is not null and j.paid
      and (j.requester_id = auth.uid() or j.mate_id = auth.uid())
  )
$$;

alter table public.messages enable row level security;
create policy "chat members read" on public.messages for select to authenticated using (public.is_chat_member(job_id));
create policy "chat members write" on public.messages for insert to authenticated with check (
  sender_id = auth.uid()
  and public.is_chat_member(job_id)
  and exists (select 1 from public.jobs j where j.id = job_id and j.status <> 'cancelled')
);
grant select, insert on public.messages to authenticated;
grant all on public.messages to service_role;
grant execute on function public.is_chat_member(uuid) to authenticated;

alter publication supabase_realtime add table public.messages;

-- ---------------------------------------------------------------------------
-- 푸시 토큰 (앱이 로그인할 때 등록, 로그아웃할 때 삭제)
-- ---------------------------------------------------------------------------
create table public.push_tokens (
  token text primary key,
  user_id uuid not null references public.profiles on delete cascade,
  platform text not null default '',
  updated_at timestamptz not null default now()
);
alter table public.push_tokens enable row level security;
create policy "own push tokens" on public.push_tokens for select to authenticated using (user_id = auth.uid());
grant select on public.push_tokens to authenticated;
grant all on public.push_tokens to service_role;

-- 한 휴대폰에서 계정을 바꿔 로그인하면 토큰 주인을 새 계정으로 옮깁니다.
create or replace function public.register_push_token(p_token text, p_platform text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or p_token !~ '^Expo(nent)?PushToken\[.+\]$' then raise exception 'invalid push token'; end if;
  insert into public.push_tokens (token, user_id, platform) values (p_token, auth.uid(), left(coalesce(p_platform, ''), 20))
  on conflict (token) do update set user_id = excluded.user_id, platform = excluded.platform, updated_at = now();
end $$;

create or replace function public.unregister_push_token(p_token text) returns void
language sql security definer set search_path = public as $$
  delete from public.push_tokens where token = p_token and user_id = auth.uid()
$$;

revoke execute on function public.register_push_token, public.unregister_push_token from anon, public;
grant execute on function public.register_push_token, public.unregister_push_token to authenticated;

-- ---------------------------------------------------------------------------
-- 알림 기록 + 발송
-- ---------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  kind text not null,
  job_id uuid references public.jobs on delete cascade,
  title text not null,
  body text not null,
  url text not null default '/',
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;
create policy "own notifications" on public.notifications for select to authenticated using (user_id = auth.uid());
grant select on public.notifications to authenticated;
grant all on public.notifications to service_role;

-- notifications에 행이 생기면 받는 사람의 모든 휴대폰으로 Expo 푸시 발송
create or replace function public.send_push() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare v_msgs jsonb;
begin
  select jsonb_agg(jsonb_build_object(
    'to', t.token, 'title', new.title, 'body', new.body, 'sound', 'default',
    'channelId', 'default', 'priority', 'high', 'data', jsonb_build_object('url', new.url, 'kind', new.kind)
  )) into v_msgs
  from public.push_tokens t where t.user_id = new.user_id;
  if v_msgs is not null then
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      body := v_msgs,
      headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb
    );
  end if;
  return new;
exception when others then
  raise warning 'push failed: %', sqlerrm;
  return new;
end $$;
create trigger notifications_send_push after insert on public.notifications
  for each row execute function public.send_push();

-- 알림 문구 (받는 사람의 언어로). p_args: name, address, when 등
create or replace function public.notify(p_user uuid, p_kind text, p_job uuid, p_url text, p_args jsonb default '{}')
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_lang text;
  v_title text;
  v_body text;
  a jsonb := coalesce(p_args, '{}');
begin
  if p_user is null then return; end if;
  select lang into v_lang from public.profiles where id = p_user;
  v_lang := coalesce(v_lang, 'en');

  if v_lang = 'ko' then
    case p_kind
      when 'new_job' then v_title := '새 인스펙션 의뢰'; v_body := format('%s · %s · %s', a->>'suburb', a->>'when', a->>'price');
      when 'applied' then v_title := format('%s 님이 지원했어요', a->>'name'); v_body := format('%s 의뢰에서 Mate를 선택하세요.', a->>'address');
      when 'booked' then v_title := '인스펙션이 배정됐어요'; v_body := format('%s · %s. 결제 완료, 리포트 확인 후 정산돼요.', a->>'address', a->>'when');
      when 'not_selected' then v_title := '다른 Mate가 선택됐어요'; v_body := format('%s 의뢰는 다른 Mate에게 배정됐어요. 다른 일감을 찾아보세요.', a->>'address');
      when 'checked_in' then v_title := 'Mate가 현장에 도착했어요'; v_body := format('%s 님이 %s 에 체크인했어요.', a->>'name', a->>'address');
      when 'reported' then v_title := '리포트가 도착했어요'; v_body := format('%s 리포트를 확인하고 확정해 주세요.', a->>'address');
      when 'completed' then v_title := '정산이 확정됐어요'; v_body := format('의뢰인이 %s 리포트를 확인했어요. 수익이 지급됩니다.', a->>'address');
      when 'disputed' then v_title := '의뢰인이 문제를 신고했어요'; v_body := format('%s 건은 확인될 때까지 정산이 보류돼요.', a->>'address');
      when 'cancelled' then v_title := '의뢰가 취소됐어요'; v_body := format('지원한 %s 의뢰가 취소됐어요.', a->>'address');
      when 'message' then v_title := a->>'name'; v_body := a->>'text';
      else return;
    end case;
  else
    case p_kind
      when 'new_job' then v_title := 'New inspection request'; v_body := format('%s · %s · %s', a->>'suburb', a->>'when', a->>'price');
      when 'applied' then v_title := format('%s applied', a->>'name'); v_body := format('Choose your Mate for %s.', a->>'address');
      when 'booked' then v_title := 'You''re booked'; v_body := format('%s · %s. Paid and held until the report is confirmed.', a->>'address', a->>'when');
      when 'not_selected' then v_title := 'Another Mate was chosen'; v_body := format('%s went to another Mate. Have a look at other jobs.', a->>'address');
      when 'checked_in' then v_title := 'Your Mate is on site'; v_body := format('%s checked in at %s.', a->>'name', a->>'address');
      when 'reported' then v_title := 'Your report is ready'; v_body := format('Review the report for %s and confirm.', a->>'address');
      when 'completed' then v_title := 'Payment released'; v_body := format('The client confirmed %s. Your payout is on its way.', a->>'address');
      when 'disputed' then v_title := 'The client reported an issue'; v_body := format('Payout for %s is on hold until it''s resolved.', a->>'address');
      when 'cancelled' then v_title := 'Request cancelled'; v_body := format('%s, which you applied for, was cancelled.', a->>'address');
      when 'message' then v_title := a->>'name'; v_body := a->>'text';
      else return;
    end case;
  end if;

  insert into public.notifications (user_id, kind, job_id, title, body, url)
  values (p_user, p_kind, p_job, coalesce(v_title, 'Inspecmate'), coalesce(v_body, ''), coalesce(p_url, '/'));
end $$;
revoke execute on function public.notify from anon, authenticated, public;

-- 의뢰 정보 → 알림 문구용 값
create or replace function public.job_args(j public.jobs) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'address', j.address || ', ' || j.suburb,
    'suburb', j.suburb,
    'when', to_char(j.inspect_date, 'DD/MM') || ' ' || j.inspect_time,
    'price', 'A$' || ((j.price_cents * (1 - public.platform_fee_rate())) / 100)::numeric(10, 2)
  )
$$;
revoke execute on function public.job_args from anon, authenticated, public;

-- 새 의뢰 → 푸시를 받을 수 있는 모든 Mate (의뢰인 본인 제외)
create or replace function public.on_job_created() returns trigger
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select distinct p.id from public.profiles p join public.push_tokens t on t.user_id = p.id
           where p.is_mate and p.id <> new.requester_id loop
    perform public.notify(r.id, 'new_job', new.id, '/task/' || new.id, public.job_args(new));
  end loop;
  return new;
exception when others then
  raise warning 'notify failed: %', sqlerrm;
  return new;
end $$;
create trigger jobs_notify_created after insert on public.jobs
  for each row execute function public.on_job_created();

-- Mate 지원 → 의뢰인
create or replace function public.on_application() returns trigger
language plpgsql security definer set search_path = public as $$
declare j public.jobs; v_name text;
begin
  select * into j from public.jobs where id = new.job_id;
  select full_name into v_name from public.profiles where id = new.mate_id;
  perform public.notify(j.requester_id, 'applied', j.id, '/job/' || j.id,
    public.job_args(j) || jsonb_build_object('name', coalesce(nullif(v_name, ''), 'A Mate')));
  return new;
exception when others then
  raise warning 'notify failed: %', sqlerrm;
  return new;
end $$;
create trigger applications_notify after insert on public.applications
  for each row execute function public.on_application();

-- 의뢰 상태 변경 → 관련된 사람
create or replace function public.on_job_status() returns trigger
language plpgsql security definer set search_path = public as $$
declare a jsonb; v_mate_name text; r record;
begin
  if new.status = old.status then return new; end if;
  a := public.job_args(new);
  select full_name into v_mate_name from public.profiles where id = new.mate_id;
  a := a || jsonb_build_object('name', coalesce(nullif(v_mate_name, ''), 'Your Mate'));

  case new.status
    when 'assigned' then
      perform public.notify(new.mate_id, 'booked', new.id, '/task/' || new.id, a);
      -- 선택되지 않은 지원자 (결제 웹훅이 지원 기록을 지우기 전에 이 트리거가 먼저 실행됩니다)
      for r in select mate_id from public.applications where job_id = new.id and mate_id <> new.mate_id loop
        perform public.notify(r.mate_id, 'not_selected', new.id, '/jobs', a);
      end loop;
    when 'checked_in' then perform public.notify(new.requester_id, 'checked_in', new.id, '/job/' || new.id, a);
    when 'reported' then perform public.notify(new.requester_id, 'reported', new.id, '/job/' || new.id, a);
    when 'completed' then perform public.notify(new.mate_id, 'completed', new.id, '/task/' || new.id, a);
    when 'disputed' then perform public.notify(new.mate_id, 'disputed', new.id, '/task/' || new.id, a);
    when 'cancelled' then
      for r in select mate_id from public.applications where job_id = new.id loop
        perform public.notify(r.mate_id, 'cancelled', new.id, '/jobs', a);
      end loop;
    else null;
  end case;
  return new;
exception when others then
  raise warning 'notify failed: %', sqlerrm;
  return new;
end $$;
create trigger jobs_notify_status after update of status on public.jobs
  for each row execute function public.on_job_status();

-- 새 메시지 → 상대방
create or replace function public.on_message() returns trigger
language plpgsql security definer set search_path = public as $$
declare j public.jobs; v_name text; v_to uuid;
begin
  select * into j from public.jobs where id = new.job_id;
  v_to := case when new.sender_id = j.requester_id then j.mate_id else j.requester_id end;
  select full_name into v_name from public.profiles where id = new.sender_id;
  perform public.notify(v_to, 'message', j.id, '/chat/' || j.id, jsonb_build_object(
    'name', coalesce(nullif(v_name, ''), 'Inspecmate'),
    'text', case when char_length(new.body) > 140 then left(new.body, 139) || '…' else new.body end
  ));
  return new;
exception when others then
  raise warning 'notify failed: %', sqlerrm;
  return new;
end $$;
create trigger messages_notify after insert on public.messages
  for each row execute function public.on_message();

revoke execute on function public.send_push, public.on_job_created, public.on_application, public.on_job_status, public.on_message
  from anon, authenticated, public;
