-- Mate가 선정되면 이메일로도 알려 주고, 인스펙션 전날 저녁 6시(브리즈번)에 한 번 더 알려 줘요. (2026-12-23 YC)
-- - 'booked'(선정됨) 알림: 지금처럼 앱 알림 + 이제 이메일도 가요.
-- - 'job_reminder'(내일 인스펙션) 알림: 새로 생겨요. 앱 알림 + 이메일.
-- - 이 두 메일은 배정된 일감 안내라서 "새 의뢰 이메일 알림"을 꺼 둔 Mate에게도 가요.
-- 여러 번 실행해도 괜찮아요. Supabase 대시보드 > SQL Editor에 붙여넣고 Run 해 주세요.
-- (먼저 supabase_mate_alerts.sql 이 실행돼 있어야 해요.)

alter table public.jobs add column if not exists reminded_at timestamptz;

-- ---------------------------------------------------------------------------
-- 내일 인스펙션이 있는 Mate에게 알림 (매일 저녁 6시 브리즈번 = 08:00 UTC)
-- ---------------------------------------------------------------------------
create or replace function public.remind_tomorrow_jobs() returns int
language plpgsql security definer set search_path = public as $$
declare
  j public.jobs;
  v_lang text;
  v_title text;
  v_body text;
  v_when text;
  v_n int := 0;
  v_tomorrow date := (now() at time zone 'Australia/Brisbane')::date + 1;
begin
  for j in select * from public.jobs
            where status = 'assigned' and mate_id is not null and reminded_at is null
              and inspect_date = v_tomorrow
            for update skip locked loop
    select coalesce(lang, 'en') into v_lang from public.profiles where id = j.mate_id;
    v_when := to_char(j.inspect_date, 'DD/MM') || ' ' || j.inspect_time;
    case v_lang
      when 'ko' then v_title := '내일 인스펙션이 있어요';
        v_body := format('%s, %s · %s. 시간 맞춰 도착해서 앱에서 체크인해 주세요.', j.address, j.suburb, v_when);
      when 'ja' then v_title := '明日は内見の日です';
        v_body := format('%s, %s · %s。時間どおりに着いたら、アプリでチェックインしてくださいね。', j.address, j.suburb, v_when);
      when 'zh' then v_title := '明天有看房任务';
        v_body := format('%s, %s · %s。请准时到达，并在应用里签到。', j.address, j.suburb, v_when);
      when 'es' then v_title := 'Mañana tienes una inspección';
        v_body := format('%s, %s · %s. Llega a tiempo y haz check-in en la app.', j.address, j.suburb, v_when);
      else v_title := 'Inspection tomorrow';
        v_body := format('%s, %s · %s. Get there on time and check in on the app.', j.address, j.suburb, v_when);
    end case;
    insert into public.notifications (user_id, kind, job_id, title, body, url)
    values (j.mate_id, 'job_reminder', j.id, v_title, v_body, '/task/' || j.id);
    update public.jobs set reminded_at = now() where id = j.id;
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;
revoke execute on function public.remind_tomorrow_jobs() from anon, authenticated, public;

-- 날짜를 바꾸면(의뢰 수정) 전날 알림을 다시 보낼 수 있게
create or replace function public.jobs_reminder_reset() returns trigger
language plpgsql as $$
begin
  if new.inspect_date is distinct from old.inspect_date or new.inspect_time is distinct from old.inspect_time then
    new.reminded_at := null;
  end if;
  return new;
end $$;
drop trigger if exists jobs_reminder_reset on public.jobs;
create trigger jobs_reminder_reset before update of inspect_date, inspect_time on public.jobs
  for each row execute function public.jobs_reminder_reset();

select cron.schedule('mate-tomorrow-reminder', '0 8 * * *', $$ select public.remind_tomorrow_jobs() $$);

-- ---------------------------------------------------------------------------
-- 이메일: 새 의뢰·부스트(지금처럼) + 선정됨·내일 인스펙션(새로)
-- ---------------------------------------------------------------------------
create or replace function public.send_job_email() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_key text;
  v_to text;
  v_on boolean;
  v_lang text;
  v_link text;
  v_cta text;
  v_foot text;
  v_prep text := '';
  v_booked boolean := new.kind in ('booked', 'job_reminder');
begin
  if new.kind not in ('new_job', 'job_boosted', 'booked', 'job_reminder') then return new; end if;
  select decrypted_secret into v_key from vault.decrypted_secrets where name = 'resend_api_key';
  if coalesce(v_key, '') = '' then return new; end if;
  select u.email, coalesce(p.job_email, true), coalesce(p.lang, 'en') into v_to, v_on, v_lang
    from auth.users u join public.profiles p on p.id = u.id
   where u.id = new.user_id;
  -- 새 의뢰 메일만 끌 수 있어요. 배정된 일감 안내는 항상 보내요.
  if v_to is null or v_to like '%@deleted.invalid' or (not v_on and not v_booked) then return new; end if;

  v_link := public.app_url() || new.url;
  if v_booked then
    v_cta := case v_lang when 'ko' then '일감 보기' when 'ja' then '依頼を見る' when 'zh' then '查看任务' when 'es' then 'Ver trabajo' else 'View job' end;
    v_prep := case v_lang
      when 'ko' then '준비할 것: 시간 맞춰 도착하기 · 도착하면 앱에서 체크인 · 방마다 사진(Standard부터 영상) · 의뢰인의 "꼭 확인" 항목과 기타 요청사항 보기'
      when 'ja' then '準備すること：時間どおりに到着 · 着いたらアプリでチェックイン · 部屋ごとの写真（Standard以上は動画も） · 依頼者の「必ず確認」項目とその他のご要望を見る'
      when 'zh' then '准备事项：准时到达 · 到达后在应用里签到 · 每个房间拍照（Standard 起需要视频） · 查看委托人的「必看」项目和其他要求'
      when 'es' then 'Para preparar: llega a tiempo · haz check-in en la app al llegar · fotos de cada habitación (video desde Standard) · revisa lo que el cliente quiere comprobar y otras solicitudes'
      else 'To prepare: get there on time · check in on the app when you arrive · photos of every room (video from Standard) · read the client''s must-checks and other requests' end;
    v_foot := case v_lang
      when 'ko' then '내가 맡은 인스펙션 안내라서 보내 드렸어요.'
      when 'ja' then '担当する内見のお知らせとしてお送りしました。'
      when 'zh' then '这是你负责的看房任务通知。'
      when 'es' then 'Te escribimos porque esta inspección está a tu cargo.'
      else 'You''re getting this because this inspection is booked with you.' end;
  else
    v_cta := case v_lang when 'ko' then '의뢰 보기' when 'ja' then '依頼を見る' when 'zh' then '查看委托' when 'es' then 'Ver solicitud' else 'View request' end;
    v_foot := case v_lang
      when 'ko' then '가까운 곳에 새 의뢰가 있어서 보내 드렸어요. 이메일 알림은 앱 > 일감 찾기 > 알림 위치에서 끌 수 있어요.'
      when 'ja' then '近くに新しい依頼があるためお送りしました。メール通知はアプリの「依頼を探す」> 通知エリアでオフにできます。'
      when 'zh' then '附近有新委托，所以通知你。可在应用「找委托」> 提醒位置中关闭邮件提醒。'
      when 'es' then 'Te avisamos porque hay una nueva solicitud cerca. Puedes desactivar los correos en la app > Buscar trabajos > zona de alertas.'
      else 'You''re getting this because there''s a new request near you. Turn off email alerts in the app under Browse jobs > alert area.' end;
  end if;

  perform net.http_post(
    url := 'https://api.resend.com/emails',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_key),
    body := jsonb_build_object(
      'from', 'Inspecto <no-reply@mail.inspectorentals.com.au>',
      'to', jsonb_build_array(v_to),
      'subject', new.title || ' · ' || new.body,
      'text', new.title || E'\n' || new.body
        || case when v_prep <> '' then E'\n\n' || v_prep else '' end
        || E'\n\n' || v_cta || ': ' || v_link || E'\n\n' || v_foot,
      'html', '<div style="font-family:Arial,sans-serif;max-width:480px">'
        || '<h2 style="color:#0F6B5C;margin:0 0 8px">' || replace(replace(new.title, '<', '&lt;'), '>', '&gt;') || '</h2>'
        || '<p style="font-size:16px;margin:0 0 20px">' || replace(replace(new.body, '<', '&lt;'), '>', '&gt;') || '</p>'
        || case when v_prep <> '' then '<p style="font-size:14px;background:#F3F7F6;border-radius:8px;padding:12px;margin:0 0 20px">' || v_prep || '</p>' else '' end
        || '<a href="' || v_link || '" style="background:#0F6B5C;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:bold">' || v_cta || '</a>'
        || '<p style="color:#888;font-size:12px;margin-top:28px">' || v_foot || '</p></div>'
    ),
    timeout_milliseconds := 10000
  );
  return new;
exception when others then
  raise warning 'job email failed: %', sqlerrm;
  return new;
end $$;
revoke execute on function public.send_job_email() from anon, authenticated, public;
drop trigger if exists notifications_send_email on public.notifications;
create trigger notifications_send_email after insert on public.notifications
  for each row execute function public.send_job_email();
