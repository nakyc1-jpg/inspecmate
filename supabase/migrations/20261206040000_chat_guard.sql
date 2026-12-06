-- 직거래 방지: 채팅의 연락처 자동 가리기 + 완료 7일 뒤 채팅 닫기 + 위반 기록
-- Supabase 대시보드 > SQL Editor에 붙여넣고 Run 하세요. (채팅·푸시 SQL을 먼저 실행한 프로젝트 기준)
-- 여러 번 실행해도 괜찮습니다.
--
-- * 메시지에 전화번호·이메일·링크가 있으면 저장하기 전에 [contact hidden]으로 바꿉니다.
--   (숫자 사이 띄어쓰기·하이픈, "at"/"dot"으로 쓴 이메일도 잡습니다. 완벽하진 않아요.)
-- * 가려졌거나 카톡·WhatsApp 같은 외부 메신저를 언급한 메시지는 flagged = true로 표시됩니다.
--   운영자는 Table Editor > messages에서 flagged로 거르거나, flagged_chat_senders 보기로 사람별 횟수를 봅니다.
-- * 의뢰가 완료되고 7일이 지나면 새 메시지를 보낼 수 없습니다(지난 대화는 계속 볼 수 있음).

-- ---------------------------------------------------------------------------
-- 의뢰 완료 시각 (채팅 닫는 기준)
-- ---------------------------------------------------------------------------
alter table public.jobs add column if not exists completed_at timestamptz;

create or replace function public.jobs_set_completed_at() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.status = 'completed' and old.status is distinct from 'completed' then
    new.completed_at := now();
  end if;
  return new;
end $$;
drop trigger if exists jobs_set_completed_at on public.jobs;
create trigger jobs_set_completed_at before update of status on public.jobs
  for each row execute function public.jobs_set_completed_at();

-- 이미 완료된 의뢰는 완료 시각을 모르니 지금으로 둡니다(오늘부터 7일 동안 채팅 가능).
update public.jobs set completed_at = now() where status = 'completed' and completed_at is null;

-- ---------------------------------------------------------------------------
-- 연락처 가리기
-- ---------------------------------------------------------------------------
create or replace function public.mask_contacts(p text) returns text
language plpgsql immutable set search_path = public as $$
declare s text := p;
begin
  -- 이메일 (name@site.com, name at site dot com)
  s := regexp_replace(s, '[A-Za-z0-9._%+-]+\s*(@|\(at\)|\[at\]|\s+at\s+)\s*[A-Za-z][A-Za-z0-9-]*(\s*(\.|\(dot\)|\[dot\]|\s+dot\s+)\s*[A-Za-z]{2,})+', '[contact hidden]', 'gi');
  -- 링크 (http://, www., 흔한 도메인 끝)
  s := regexp_replace(s, '(https?://|www\.)\S+', '[contact hidden]', 'gi');
  s := regexp_replace(s, '\m[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.(com|net|org|io|me|app|ly|co|au|kr)\M(/\S*)?', '[contact hidden]', 'gi');
  -- 전화번호 (호주 04xx xxx xxx, 07 xxxx xxxx, +61 ..., 한국 010-xxxx-xxxx, 그 밖의 +국가번호). 사이 공백·하이픈·점·괄호 허용
  s := regexp_replace(s, '\(?(\+?\s*61|\m0)[\s().-]*[2-478]([\s().-]*\d){8}', '[contact hidden]', 'g');
  s := regexp_replace(s, '\m01[016789]([\s.-]*\d){7,8}', '[contact hidden]', 'g');
  s := regexp_replace(s, '\+\s*\d{1,3}([\s().-]*\d){6,}', '[contact hidden]', 'g');
  return s;
end $$;

alter table public.messages add column if not exists flagged boolean not null default false;

create or replace function public.messages_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_masked text;
begin
  v_masked := public.mask_contacts(new.body);
  new.flagged := v_masked <> new.body
    or new.body ~* '(whats\s*app|kakao|카톡|카카오|telegram|텔레그램|wechat|위챗|instagram|insta\M|인스타|messenger|facebook|페이스북|line\s*id|signal\s*app|my (number|mobile|phone|email)|call me|text me|문자\s*(줘|주세요|해)|전화\s*(줘|주세요|해)|번호\s*(알려|주세요|줘)|현금|cash|bank transfer|bsb|계좌)';
  new.body := v_masked;
  return new;
end $$;
drop trigger if exists messages_guard on public.messages;
create trigger messages_guard before insert on public.messages
  for each row execute function public.messages_guard();
revoke execute on function public.messages_guard from anon, authenticated, public;

-- 앱이 flagged 값을 직접 넣지 못하게 (트리거가 정함)
revoke insert on public.messages from authenticated;
grant insert (job_id, body) on public.messages to authenticated;

-- ---------------------------------------------------------------------------
-- 완료 7일 뒤 채팅 닫기 (보내기만 막고 읽기는 그대로)
-- ---------------------------------------------------------------------------
drop policy if exists "chat members write" on public.messages;
create policy "chat members write" on public.messages for insert to authenticated with check (
  sender_id = auth.uid()
  and public.is_chat_member(job_id)
  and exists (
    select 1 from public.jobs j where j.id = job_id and j.status <> 'cancelled'
      and (j.status <> 'completed' or coalesce(j.completed_at, now()) > now() - interval '7 days')
  )
);

-- ---------------------------------------------------------------------------
-- 운영자용: 연락처를 보내려 한 횟수 (사람별). Table Editor나 SQL Editor에서 봅니다.
-- ---------------------------------------------------------------------------
create or replace view public.flagged_chat_senders with (security_invoker = true) as
select m.sender_id, p.full_name, count(*) as flagged_messages, max(m.created_at) as last_flagged_at
from public.messages m join public.profiles p on p.id = m.sender_id
where m.flagged
group by m.sender_id, p.full_name
order by flagged_messages desc;
revoke all on public.flagged_chat_senders from anon, authenticated, public;
grant select on public.flagged_chat_senders to service_role;
