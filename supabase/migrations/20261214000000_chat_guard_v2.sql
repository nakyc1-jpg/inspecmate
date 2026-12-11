-- 직거래 방지 2단계: 메신저 아이디 가리기 + 위반 기록 + 관리자 페이지 + 계정 정지
-- Supabase 대시보드 > SQL Editor에 붙여넣고 Run 하세요. 여러 번 실행해도 괜찮습니다.
-- (채팅 가드 SQL과 채팅 사진 SQL을 먼저 실행한 프로젝트 기준)
--
-- * "카톡 아이디는 abc123", "wechat: abc", "line id abc", "@abc", "abc 카톡으로" 같은
--   메신저 아이디를 [contact hidden]으로 가립니다. (전화번호·이메일·링크는 원래대로 가림)
-- * 가려졌거나, 메신저·현금 거래·"번호 알려줘" 같은 말이 있으면 chat_violations 표에
--   원래 글과 함께 기록합니다. 기록은 관리자만 앱의 "관리자" 화면에서 볼 수 있어요.
-- * 관리자는 사람별로 계정을 정지할 수 있고, 정지된 계정은 채팅·의뢰 신청·Mate 지원을 못 해요.
-- * 내 계정을 관리자로 만들기 (이메일만 바꿔서 SQL Editor에서 한 번 실행):
--     update public.profiles set is_admin = true
--     where id = (select id from auth.users where email = '내이메일@example.com');

-- ---------------------------------------------------------------------------
-- 관리자·정지 표시
-- ---------------------------------------------------------------------------
alter table public.profiles add column if not exists is_admin boolean not null default false;
alter table public.profiles add column if not exists suspended boolean not null default false;
-- 앱에서는 이 두 값을 바꿀 수 없습니다 (profiles는 이름·소개·언어만 수정 가능하게 열려 있음).

-- ---------------------------------------------------------------------------
-- 연락처 가리기 (1) 전화번호·이메일·링크 — 예전 규칙 그대로
-- ---------------------------------------------------------------------------
create or replace function public.mask_basic_contacts(p text) returns text
language plpgsql immutable set search_path = public as $$
declare s text := coalesce(p, '');
begin
  s := regexp_replace(s, '[A-Za-z0-9._%+-]+\s*(@|\(at\)|\[at\]|\s+at\s+)\s*[A-Za-z][A-Za-z0-9-]*(\s*(\.|\(dot\)|\[dot\]|\s+dot\s+)\s*[A-Za-z]{2,})+', '[contact hidden]', 'gi');
  s := regexp_replace(s, '(https?://|www\.)\S+', '[contact hidden]', 'gi');
  s := regexp_replace(s, '\m[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.(com|net|org|io|me|app|ly|co|au|kr|cn|gg)\M(/\S*)?', '[contact hidden]', 'gi');
  s := regexp_replace(s, '\(?(\+?\s*61|\m0)[\s().-]*[2-478]([\s().-]*\d){8}', '[contact hidden]', 'g');
  s := regexp_replace(s, '\m01[016789]([\s.-]*\d){7,8}', '[contact hidden]', 'g');
  s := regexp_replace(s, '\+\s*\d{1,3}([\s().-]*\d){6,}', '[contact hidden]', 'g');
  return s;
end $$;

-- ---------------------------------------------------------------------------
-- 연락처 가리기 (2) 메신저 아이디
--   앱(src/lib/chat.ts)의 데모용 규칙과 같은 내용입니다. 바꾸면 둘 다 바꿔 주세요.
-- ---------------------------------------------------------------------------
create or replace function public.mask_messenger_ids(p text) returns text
language plpgsql immutable set search_path = public as $$
declare
  s text := coalesce(p, '');
  -- 분명한 메신저 이름 (뒤에 바로 아이디가 와도 가림)
  strong text := '(?:(?<![A-Za-z0-9])(?:kakao\s*talk|kakao|katalk|ka\s*talk|we\s*chat|weixin|whats\s*app|telegram|instagram|insta|facebook|snapchat|discord|skype|viber|tiktok)(?![A-Za-z])|카카오톡|카톡|카카오|위챗|웨이신|微信|라인|텔레그램|왓츠앱|왓츠업|왓챕|인스타그램|인스타|페이스북|페북|스냅챗|디스코드|스카이프|바이버|틱톡|아이디)';
  -- 다른 뜻도 있는 말 (뒤에 "id"나 ":"가 있을 때만)
  weak text := '(?:(?<![A-Za-z0-9])(?:line|signal|messenger|fb|ig|tg|wa|snap)(?![A-Za-z])|메신저|시그널)';
  idw text := '(?:(?<![A-Za-z0-9])(?:id|user\s*name|handle|account)(?![A-Za-z])|아이디|계정)';
  conn text := '(?:[:：=]|->|=>|-|이에요|예요|입니다|은|는|이|가|도|is(?![A-Za-z]))';
  -- 아이디처럼 보이는 영문·숫자 (평범한 영어 단어는 제외)
  handle text := '(?!(?:is|me|my|or|and|the|to|for|with|instead|call|calls|calling|video|voice|chat|message|messages|msg|group|app|apps|please|pls|ok|okay|only|now|later|too|also|then|if|so|but|not|no|yes|here|there|maybe|link|talk|works|work|fine|better|easier|good|great|you|your|we|us|it|on|in|at|from|than|are|was|be|can|could|would|should|will|number|contact|mate|inspecto|thanks|thank|id|account|handle|instead|either|again|first|right|though|anyway|use|using|add|send|try|prefer|have|has|had|do|does|dont|just|via|through|by|over|about|let|lets|chat|reply)(?:[^A-Za-z0-9._-]|$))[A-Za-z0-9][A-Za-z0-9._-]{2,}';
begin
  -- 카톡 아이디는 abc / kakao: abc / 카톡 abc
  s := regexp_replace(s, strong || '\s*(?:' || idw || ')?\s*(?:' || conn || ')?\s*[@＠]?\s*' || handle, '[contact hidden]', 'gi');
  -- line id abc / line: abc
  s := regexp_replace(s, weak || '\s*(?:' || idw || '\s*(?:' || conn || ')?|[:：=])\s*[@＠]?\s*' || handle, '[contact hidden]', 'gi');
  -- my id is abc / username: abc
  s := regexp_replace(s, idw || '\s*' || conn || '\s*[@＠]?\s*' || handle, '[contact hidden]', 'gi');
  -- abc 카톡으로 / abc로 카톡 / add abc on kakao
  s := regexp_replace(s, '(?<![A-Za-z0-9._-])' || handle || '\s*(?:(?:on|via|in|at|으로|로|를|을)\s*)?' || strong, '[contact hidden]', 'gi');
  -- @abc
  s := regexp_replace(s, '(^|[^A-Za-z0-9._%+-])[@＠][A-Za-z0-9._]{3,}', '\1[contact hidden]', 'gi');
  return s;
end $$;

create or replace function public.mask_contacts(p text) returns text
language sql immutable set search_path = public as $$
  select public.mask_messenger_ids(public.mask_basic_contacts(p));
$$;

-- ---------------------------------------------------------------------------
-- 위반 기록 (원래 글 포함). 앱 사용자는 직접 못 읽고, 관리자 함수로만 봅니다.
-- ---------------------------------------------------------------------------
create table if not exists public.chat_violations (
  id bigint generated always as identity primary key,
  message_id uuid,
  job_id uuid,
  sender_id uuid not null,
  original_body text not null,
  masked_body text not null,
  reasons text[] not null default '{}',   -- contact | messenger | payment | ask_contact
  created_at timestamptz not null default now()
);
create index if not exists chat_violations_sender_idx on public.chat_violations (sender_id, created_at desc);
alter table public.chat_violations enable row level security;
revoke all on public.chat_violations from anon, authenticated, public;
grant all on public.chat_violations to service_role;

create or replace function public.chat_violation_reasons(p_body text, p_masked text) returns text[]
language plpgsql immutable set search_path = public as $$
declare r text[] := '{}'; b text := coalesce(p_body, '');
begin
  if public.mask_basic_contacts(b) <> b then r := r || 'contact'::text; end if;
  if public.mask_messenger_ids(public.mask_basic_contacts(b)) <> public.mask_basic_contacts(b)
     or b ~* '(whats\s*app|kakao|카톡|카카오|telegram|텔레그램|wechat|we\s*chat|위챗|weixin|instagram|insta\M|인스타|facebook|페이스북|페북|line\s*id|라인\s*아이디|signal\s*app|snapchat|discord|viber|skype|메신저로|아이디\s*(알려|주세요|줘|좀|뭐))'
  then r := r || 'messenger'::text; end if;
  if b ~* '(현금|계좌|입금해|송금|이체|\mcash\M|bank\s*transfer|\mbsb\M|pay\s*id|direct(ly)?\s*pay|pay\s*(you|me)\s*direct|앱\s*밖|직거래|따로\s*(결제|거래|연락)|outside\s*(the\s*)?app|off\s*(the\s*)?app)'
  then r := r || 'payment'::text; end if;
  if b ~* '(my (number|mobile|phone|email)|your (number|mobile|phone|email)|call me|text me|문자\s*(줘|주세요|해|할게)|전화\s*(줘|주세요|해|할게)|번호\s*(알려|주세요|줘|좀|뭐)|연락처\s*(알려|주세요|줘|좀))'
  then r := r || 'ask_contact'::text; end if;
  return r;
end $$;

-- 메시지 저장 전: 정지 확인 → 사진 경로 확인 → 가리기 → 위반이면 기록
create or replace function public.messages_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_masked text; v_reasons text[];
begin
  if exists (select 1 from public.profiles where id = auth.uid() and suspended) then
    raise exception 'Your account is suspended. Please contact hello@inspectorentals.com.au / 계정이 정지되었어요. hello@inspectorentals.com.au 로 문의해 주세요.';
  end if;
  new.body := coalesce(new.body, '');
  if new.image_path is not null and split_part(new.image_path, '/', 1) <> new.job_id::text then
    raise exception 'invalid image path';
  end if;
  v_masked := public.mask_contacts(new.body);
  v_reasons := public.chat_violation_reasons(new.body, v_masked);
  new.flagged := cardinality(v_reasons) > 0;
  if new.flagged then
    insert into public.chat_violations (message_id, job_id, sender_id, original_body, masked_body, reasons)
    values (new.id, new.job_id, coalesce(new.sender_id, auth.uid()), new.body, v_masked, v_reasons);
  end if;
  new.body := v_masked;
  return new;
end $$;
drop trigger if exists messages_guard on public.messages;
create trigger messages_guard before insert on public.messages
  for each row execute function public.messages_guard();
revoke execute on function public.messages_guard from anon, authenticated, public;

-- 보낸 사람에게 보여줄 내 경고 횟수
create or replace function public.my_chat_warnings() returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.chat_violations where sender_id = auth.uid();
$$;
revoke execute on function public.my_chat_warnings from anon, public;
grant execute on function public.my_chat_warnings to authenticated;

-- ---------------------------------------------------------------------------
-- 정지된 계정은 의뢰 신청·Mate 지원도 막기
-- ---------------------------------------------------------------------------
create or replace function public.block_suspended() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.profiles where id = auth.uid() and suspended) then
    raise exception 'Your account is suspended. Please contact hello@inspectorentals.com.au / 계정이 정지되었어요. hello@inspectorentals.com.au 로 문의해 주세요.';
  end if;
  return new;
end $$;
revoke execute on function public.block_suspended from anon, authenticated, public;
drop trigger if exists jobs_block_suspended on public.jobs;
create trigger jobs_block_suspended before insert on public.jobs
  for each row execute function public.block_suspended();
drop trigger if exists applications_block_suspended on public.applications;
create trigger applications_block_suspended before insert on public.applications
  for each row execute function public.block_suspended();

-- ---------------------------------------------------------------------------
-- 관리자 함수 (is_admin = true 인 사람만)
-- ---------------------------------------------------------------------------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;
grant execute on function public.is_admin to authenticated;

create or replace function public.admin_chat_violations(p_limit int default 500)
returns table (
  id bigint, created_at timestamptz, sender_id uuid, sender_name text, sender_email text,
  sender_is_mate boolean, sender_suspended boolean, sender_total int,
  job_id uuid, job_address text, original_body text, masked_body text, reasons text[]
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  return query
    select v.id, v.created_at, v.sender_id, coalesce(p.full_name, ''), coalesce(u.email, '')::text,
           coalesce(p.is_mate, false), coalesce(p.suspended, false),
           (count(*) over (partition by v.sender_id))::int,
           v.job_id, coalesce(j.address || ', ' || j.suburb, ''), v.original_body, v.masked_body, v.reasons
    from public.chat_violations v
    left join public.profiles p on p.id = v.sender_id
    left join auth.users u on u.id = v.sender_id
    left join public.jobs j on j.id = v.job_id
    order by v.created_at desc
    limit greatest(1, least(coalesce(p_limit, 500), 2000));
end $$;
revoke execute on function public.admin_chat_violations from anon, public;
grant execute on function public.admin_chat_violations to authenticated;

create or replace function public.admin_set_suspended(p_user uuid, p_suspended boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  if p_user = auth.uid() then raise exception 'You cannot suspend yourself'; end if;
  update public.profiles set suspended = p_suspended where id = p_user;
end $$;
revoke execute on function public.admin_set_suspended from anon, public;
grant execute on function public.admin_set_suspended to authenticated;

-- 예전 보기(사람별 횟수)는 그대로 둡니다: flagged_chat_senders
