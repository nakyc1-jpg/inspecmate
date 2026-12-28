-- 안 읽은 채팅 메시지 메일 (2026-12-28 YC "메세지를 보냈으면 메세지 알람을 받아야 되지 않아?")
-- 상대가 보낸 메시지를 5분 동안 안 읽으면 메일을 한 통만 보내요.
-- * 메시지가 여러 개 와도 메일은 한 통이에요. 채팅을 열어 읽은 뒤 새 메시지가 오면 그때 다시 한 통.
-- * 읽음은 이제 서버에도 저장돼요(chat_reads). 그래서 휴대폰에서 읽으면 웹에서도 "새 메시지" 표시가 사라져요.
-- * 보내지 않는 경우: 서로 차단한 사이, 관리자가 가린 메시지, 정지·삭제된 계정, 메일을 끈 사람(내 정보 > 알림),
--   24시간보다 오래된 메시지(처음 실행할 때 옛날 메시지로 메일이 쏟아지지 않게)
-- * 발송은 다른 알림 메일과 같은 Resend 키(Vault resend_api_key). 1분마다 확인해요(pg_cron).
-- 실행: SQL Editor에 붙여넣고 Run. 여러 번 실행해도 안전해요. 먼저 supabase_chat_report_block.sql이 실행돼 있어야 해요.

-- ---------------------------------------------------------------------------
-- 1) 채팅 읽음 기록 + 메일 보낸 기록
-- ---------------------------------------------------------------------------
create table if not exists public.chat_reads (
  job_id uuid not null references public.jobs on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  read_at timestamptz,
  emailed_at timestamptz,
  primary key (job_id, user_id)
);
alter table public.chat_reads enable row level security;
drop policy if exists "own chat reads" on public.chat_reads;
create policy "own chat reads" on public.chat_reads for select to authenticated using (user_id = auth.uid());
revoke all on public.chat_reads from anon, authenticated;
grant select on public.chat_reads to authenticated;
grant all on public.chat_reads to service_role;

-- 채팅을 열었거나, 열어 둔 채팅에 새 메시지가 왔을 때 앱이 불러요
create or replace function public.mark_chat_read(p_job uuid) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare v_now timestamptz := now();
begin
  if not public.is_chat_member(p_job) then return null; end if;
  insert into public.chat_reads (job_id, user_id, read_at) values (p_job, auth.uid(), v_now)
  on conflict (job_id, user_id) do update set read_at = greatest(coalesce(chat_reads.read_at, v_now), v_now);
  return v_now;
end $$;
revoke execute on function public.mark_chat_read(uuid) from anon, public;
grant execute on function public.mark_chat_read(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 2) 메일 끄기 (내 정보 > 알림). 의뢰인·Mate 모두
-- ---------------------------------------------------------------------------
alter table public.profiles add column if not exists chat_email boolean not null default true;
grant update (chat_email) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- 3) 5분 넘게 안 읽은 메시지가 있는 사람에게 메일 한 통
-- ---------------------------------------------------------------------------
create or replace function public.chat_unread_wait() returns interval language sql immutable as $$ select interval '5 minutes' $$;

create or replace function public.email_unread_chats() returns int
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_key text;
  r record;
  m record;
  v_n int := 0;
  v_lang text;
  v_subject text;
  v_intro text;
  v_cta text;
  v_foot text;
  v_link text;
  v_lines_text text;
  v_lines_html text;
  v_line text;
begin
  select decrypted_secret into v_key from vault.decrypted_secrets where name = 'resend_api_key';
  if coalesce(v_key, '') = '' then return 0; end if;

  for r in
    with pairs as (
      -- 받는 사람 = 메시지를 보내지 않은 쪽(의뢰인 또는 배정된 Mate)
      select msg.job_id,
             case when msg.sender_id = j.requester_id then j.mate_id else j.requester_id end as to_id,
             msg.sender_id,
             count(*) as n,
             max(msg.created_at) as last_at
        from public.messages msg
        join public.jobs j on j.id = msg.job_id and j.mate_id is not null
        left join public.chat_reads cr
          on cr.job_id = msg.job_id
         and cr.user_id = case when msg.sender_id = j.requester_id then j.mate_id else j.requester_id end
       where msg.removed_at is null
         and msg.created_at > now() - interval '24 hours'
         and msg.created_at > coalesce(cr.read_at, '-infinity')
         -- 지난번 메일 뒤로 아직 안 읽었으면 다시 보내지 않아요 (메일은 "안 읽은 묶음"마다 한 통)
         and (cr.emailed_at is null or cr.emailed_at <= coalesce(cr.read_at, '-infinity'))
       group by 1, 2, 3
    )
    select pr.*, u.email, coalesce(p.lang, 'en') as lang, coalesce(nullif(s.full_name, ''), 'Inspecto') as sender_name,
           coalesce(nullif(p.full_name, ''), '') as to_name, j.requester_id
      from pairs pr
      join public.jobs j on j.id = pr.job_id
      join public.profiles p on p.id = pr.to_id
      join auth.users u on u.id = pr.to_id
      join public.profiles s on s.id = pr.sender_id
     -- 가장 오래된 안 읽은 메시지가 5분 지났을 때 (마지막 메시지 기준이면 계속 대화 중일 때 영영 안 갈 수 있어요)
     where (select min(x.created_at) from public.messages x
             where x.job_id = pr.job_id and x.sender_id = pr.sender_id and x.removed_at is null
               and x.created_at > coalesce((select cr2.read_at from public.chat_reads cr2
                                             where cr2.job_id = pr.job_id and cr2.user_id = pr.to_id), '-infinity')
           ) <= now() - public.chat_unread_wait()
       and coalesce(p.chat_email, true)
       and not coalesce(p.suspended, false)
       and u.email is not null and u.email not like '%@deleted.invalid'
       and not public.blocked_pair(pr.to_id, pr.sender_id)
     limit 50
  loop
    -- 먼저 기록해서, 메일 발송이 실패해도 같은 묶음으로 계속 보내지 않게 해요
    insert into public.chat_reads (job_id, user_id, emailed_at) values (r.job_id, r.to_id, now())
    on conflict (job_id, user_id) do update set emailed_at = now();

    v_lang := r.lang;
    v_link := public.app_url() || '/chat/' || r.job_id;
    case v_lang
      when 'ko' then
        v_subject := format('%s 님이 메시지를 보냈어요', r.sender_name);
        v_intro := case when r.n > 1 then format('읽지 않은 메시지가 %s개 있어요.', r.n) else '읽지 않은 메시지가 있어요.' end;
        v_cta := '채팅 열기';
        v_foot := '5분 동안 메시지를 읽지 않으셔서 보내 드렸어요. 이 메일은 앱 > 내 정보 > 알림에서 끌 수 있어요.';
      when 'ja' then
        v_subject := format('%sさんからメッセージが届きました', r.sender_name);
        v_intro := case when r.n > 1 then format('未読メッセージが%s件あります。', r.n) else '未読メッセージがあります。' end;
        v_cta := 'チャットを開く';
        v_foot := '5分間メッセージが未読だったためお送りしました。このメールはアプリの「マイアカウント」>「通知」でオフにできます。';
      when 'zh' then
        v_subject := format('%s 给你发了消息', r.sender_name);
        v_intro := case when r.n > 1 then format('你有 %s 条未读消息。', r.n) else '你有一条未读消息。' end;
        v_cta := '打开聊天';
        v_foot := '消息 5 分钟未读，所以通知你。可在应用「我的账户」>「通知」中关闭此邮件。';
      when 'es' then
        v_subject := format('%s te envió un mensaje', r.sender_name);
        v_intro := case when r.n > 1 then format('Tienes %s mensajes sin leer.', r.n) else 'Tienes un mensaje sin leer.' end;
        v_cta := 'Abrir chat';
        v_foot := 'Te avisamos porque el mensaje lleva 5 minutos sin leer. Puedes desactivar estos correos en la app > Mi cuenta > Notificaciones.';
      else
        v_subject := format('%s sent you a message', r.sender_name);
        v_intro := case when r.n > 1 then format('You have %s unread messages.', r.n) else 'You have an unread message.' end;
        v_cta := 'Open chat';
        v_foot := 'You''re getting this because a message has been unread for 5 minutes. Turn these emails off in the app under My account > Notifications.';
    end case;

    -- 최근 메시지 3개까지 미리 보기 (연락처·욕설은 저장할 때 이미 가려져 있어요)
    v_lines_text := '';
    v_lines_html := '';
    for m in
      select * from (
        select x.body, x.image_path, x.created_at from public.messages x
         where x.job_id = r.job_id and x.sender_id = r.sender_id and x.removed_at is null
           and x.created_at > coalesce((select cr3.read_at from public.chat_reads cr3
                                         where cr3.job_id = r.job_id and cr3.user_id = r.to_id), '-infinity')
         order by x.created_at desc limit 3
      ) t order by created_at
    loop
      v_line := btrim(coalesce(m.body, ''));
      if v_line = '' then
        v_line := case v_lang when 'ko' then '📷 사진' when 'ja' then '📷 写真' when 'zh' then '📷 照片' when 'es' then '📷 Foto' else '📷 Photo' end;
      elsif m.image_path is not null then
        v_line := '📷 ' || v_line;
      end if;
      if char_length(v_line) > 300 then v_line := left(v_line, 299) || '…'; end if;
      v_lines_text := v_lines_text || '“' || v_line || '”' || E'\n';
      v_lines_html := v_lines_html
        || '<p style="font-size:15px;margin:0 0 8px;padding:10px 14px;background:#F2F5F4;border-radius:12px">'
        || replace(replace(replace(v_line, '&', '&amp;'), '<', '&lt;'), '>', '&gt;') || '</p>';
    end loop;

    perform net.http_post(
      url := 'https://api.resend.com/emails',
      headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_key),
      body := jsonb_build_object(
        'from', 'Inspecto <no-reply@mail.inspectorentals.com.au>',
        'to', jsonb_build_array(r.email),
        'subject', v_subject,
        'text', v_intro || E'\n\n' || v_lines_text || E'\n' || v_cta || ': ' || v_link || E'\n\n' || v_foot,
        'html', '<div style="font-family:Arial,sans-serif;max-width:480px">'
          || '<h2 style="color:#0F6B5C;margin:0 0 8px">' || replace(replace(replace(v_subject, '&', '&amp;'), '<', '&lt;'), '>', '&gt;') || '</h2>'
          || '<p style="font-size:15px;margin:0 0 14px;color:#444">' || v_intro || '</p>'
          || v_lines_html
          || '<p style="margin:20px 0 0"><a href="' || v_link || '" style="background:#0F6B5C;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:bold">' || v_cta || '</a></p>'
          || '<p style="color:#888;font-size:12px;margin-top:28px">' || v_foot || '</p></div>'
      ),
      timeout_milliseconds := 10000
    );
    v_n := v_n + 1;
  end loop;
  return v_n;
exception when others then
  raise warning 'unread chat email failed: %', sqlerrm;
  return v_n;
end $$;
revoke execute on function public.email_unread_chats() from anon, authenticated, public;

-- ---------------------------------------------------------------------------
-- 4) 1분마다 확인 (같은 이름이 있으면 먼저 지우고 다시 만들어요)
-- ---------------------------------------------------------------------------
create extension if not exists pg_cron;
do $$ begin
  perform cron.unschedule('chat-unread-email');
exception when others then null; end $$;
select cron.schedule('chat-unread-email', '* * * * *', $$ select public.email_unread_chats() $$);
