-- 관리자 이메일 알림 (2026-12-28 YC): 중개인 거부 신고와 의뢰인 문제 제기를 놓치지 않게 관리자 계정 메일로 보내요.
-- 보내는 때: 중개인 거부 신고 접수 / 문제 제기 접수 / Mate가 보완을 제출해 다시 검토가 필요할 때
-- 받는 사람: profiles.is_admin = true 인 계정의 가입 이메일. 발송은 Mate 알림 메일과 같은 Resend 키(Vault resend_api_key)
-- 실행: SQL Editor에 붙여넣고 Run. 여러 번 실행해도 안전해요. 먼저 supabase_agent_refusal.sql과 문제 제기 SQL이 실행돼 있어야 해요.

create or replace function public.email_admins(p_subject text, p_lines text[], p_url text)
returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_key text;
  v_to jsonb;
  v_link text := public.app_url() || p_url;
  v_text text := array_to_string(p_lines, E'\n');
  v_html text := '';
  l text;
begin
  select decrypted_secret into v_key from vault.decrypted_secrets where name = 'resend_api_key';
  if coalesce(v_key, '') = '' then return; end if;
  select jsonb_agg(u.email) into v_to
    from public.profiles p join auth.users u on u.id = p.id
   where p.is_admin and u.email is not null and u.email not like '%@deleted.invalid';
  if v_to is null then return; end if;
  foreach l in array p_lines loop
    v_html := v_html || '<p style="font-size:15px;margin:0 0 6px">' || replace(replace(replace(l, '&', '&amp;'), '<', '&lt;'), '>', '&gt;') || '</p>';
  end loop;
  -- 받는 사람끼리 주소가 보이지 않게 한 명씩 보내요
  for l in select jsonb_array_elements_text(v_to) loop
    perform net.http_post(
      url := 'https://api.resend.com/emails',
      headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_key),
      body := jsonb_build_object(
        'from', 'Inspecto <no-reply@mail.inspectorentals.com.au>',
        'to', jsonb_build_array(l),
        'subject', '[Inspecto 관리자] ' || p_subject,
        'text', p_subject || E'\n\n' || v_text || E'\n\n관리자 화면: ' || v_link,
        'html', '<div style="font-family:Arial,sans-serif;max-width:520px">'
          || '<h2 style="color:#0F6B5C;margin:0 0 12px">' || replace(replace(p_subject, '<', '&lt;'), '>', '&gt;') || '</h2>'
          || v_html
          || '<p style="margin:20px 0 0"><a href="' || v_link || '" style="background:#0F6B5C;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:bold">관리자 화면 열기</a></p>'
          || '<p style="color:#888;font-size:12px;margin-top:28px">관리자 계정이라서 보내 드렸어요. 처리는 앱의 내 정보 > 관리자 메뉴에서 할 수 있어요.</p></div>'
      ),
      timeout_milliseconds := 10000
    );
  end loop;
exception when others then
  raise warning 'admin email failed: %', sqlerrm;
end $$;
revoke execute on function public.email_admins(text, text[], text) from anon, authenticated, public;

-- 중개인 거부 신고가 들어오면
create or replace function public.agent_refusals_email_admin() returns trigger
language plpgsql security definer set search_path = public as $$
declare j public.jobs;
begin
  select * into j from public.jobs where id = new.job_id;
  perform public.email_admins(
    '중개인 거부 신고 (검토 필요)',
    array[
      '종류: ' || case new.kind when 'entry' then '입장까지 거부' else '촬영만 거부' end,
      '주소: ' || coalesce(j.address || ', ' || j.suburb, '-'),
      '인스펙션: ' || coalesce(j.inspect_date::text, '-') || ' ' || coalesce(left(j.inspect_time::text, 5), ''),
      '중개인: ' || coalesce(new.agent_name, '-') || ' · ' || coalesce(new.agency, '-'),
      '중개인이 한 말: ' || coalesce(nullif(new.reason, ''), '-'),
      '승인하기 전에는 환불도 Mate 지급도 되지 않아요.'
    ],
    '/admin-refusals');
  return new;
exception when others then
  raise warning 'refusal admin email failed: %', sqlerrm;
  return new;
end $$;
revoke execute on function public.agent_refusals_email_admin() from anon, authenticated, public;
drop trigger if exists agent_refusals_email_admin on public.agent_refusals;
create trigger agent_refusals_email_admin after insert on public.agent_refusals
  for each row execute function public.agent_refusals_email_admin();

-- 문제 제기가 들어오거나(다시 제기 포함), Mate가 보완을 제출했을 때
create or replace function public.disputes_email_admin() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  j public.jobs;
  v_fix boolean := new.status = 'fix_submitted';
begin
  if not (new.status = 'open' or v_fix) then return new; end if;
  if tg_op = 'UPDATE' and old.status = new.status then return new; end if;
  select * into j from public.jobs where id = new.job_id;
  perform public.email_admins(
    case when v_fix then 'Mate가 보완을 제출했어요 (검토 필요)' else '의뢰인 문제 제기 (검토 필요)' end,
    array[
      '주소: ' || coalesce(j.address || ', ' || j.suburb, '-'),
      '인스펙션: ' || coalesce(j.inspect_date::text, '-') || ' ' || coalesce(left(j.inspect_time::text, 5), ''),
      case when v_fix then 'Mate 메모: ' || coalesce(nullif(new.fix_note, ''), '-')
      else '이유: ' || case new.category
        when 'inaccurate' then '리포트 내용이 실제와 달라요'
        when 'photos' then '사진·영상이 부족하거나 잘 안 보여요'
        when 'priorities' then '요청한 ''꼭 확인'' 항목이 빠졌어요'
        when 'no_show' then 'Mate가 방문하지 않았거나 늦었어요'
        when 'no_call' then '영상통화를 하지 않았어요'
        else '기타' end end,
      case when v_fix then '보완 요청: ' || coalesce(nullif(new.fix_request, ''), '-')
      else '내용: ' || coalesce(nullif(new.details, ''), '-') end,
      '처리하기 전에는 Mate에게 지급되지 않아요.'
    ],
    '/admin-disputes');
  return new;
exception when others then
  raise warning 'dispute admin email failed: %', sqlerrm;
  return new;
end $$;
revoke execute on function public.disputes_email_admin() from anon, authenticated, public;
drop trigger if exists disputes_email_admin on public.disputes;
create trigger disputes_email_admin after insert or update of status on public.disputes
  for each row execute function public.disputes_email_admin();
