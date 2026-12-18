-- 주변 Mate 새 의뢰 알림 v2: 앱 안 알림 + 이메일 (2026-12-18 YC 요청 "의뢰 신청하면 주변 Mate에게 알림")
-- Supabase 대시보드 > SQL Editor에 붙여넣고 Run 하세요. 여러 번 실행해도 괜찮아요.
-- 먼저 필요한 것: 채팅·푸시 SQL, 가까운 Mate 알림 SQL, 큰 집 추가 요금·부스트 SQL, 채팅 차단 v2 SQL(suspended)
--
-- 왜 알림이 안 왔나요?
--   지금까지 새 의뢰 알림은 "휴대폰 푸시 토큰이 있는 Mate"에게만 만들어졌어요. 그런데 푸시 토큰은
--   스토어/개발 빌드(EAS)에서만 생기고, Expo Go(안드로이드)·웹에서는 생기지 않아요. 그래서 아직은 아무 Mate도 못 받았어요.
-- 이렇게 바꿔요
--   1) 푸시 토큰이 없어도 알림을 만들어요 (거리 규칙은 그대로: 5km → 30분 뒤 10km, 부스트는 20km).
--   2) 앱(웹·Expo Go 포함)을 열어 두면 화면 위에 알림 배너가 떠요 (notifications 실시간 구독).
--   3) 이메일로도 보내요: 새 의뢰·부스트 알림을 Mate 가입 이메일로 (Resend). Mate가 앱에서 끌 수 있어요.
--      Resend API 키를 Vault에 'resend_api_key' 로 넣어야 보내져요 (supabase_resend_key.sql). 키가 없으면 이메일만 건너뛰어요.
--   4) 정지된 계정에는 보내지 않아요.
-- 나중에 스토어/개발 빌드가 생기면 휴대폰 푸시도 같은 알림으로 자동으로 가요 (지금 코드 그대로).

-- ---------------------------------------------------------------------------
-- 1) Mate가 이메일 알림을 끌 수 있는 칸
-- ---------------------------------------------------------------------------
alter table public.profiles add column if not exists job_email boolean not null default true;
grant update (job_email) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- 2) 앱 안 알림: notifications 실시간 구독 허용 (본인 것만 보임, RLS 그대로)
-- ---------------------------------------------------------------------------
do $$ begin
  alter publication supabase_realtime add table public.notifications;
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- 3) 새 의뢰 알림 (푸시 토큰 조건 빼고, 정지 계정 제외)
-- ---------------------------------------------------------------------------
create or replace function public.job_alert_round(p_job uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  j public.jobs;
  a jsonb;
  r record;
  n int := 0;
  v_has_geo boolean;
begin
  select * into j from public.jobs where id = p_job for update;
  if j.id is null or j.status <> 'open' or j.alert_stage >= 2 then
    return jsonb_build_object('stage', coalesce(j.alert_stage, -1), 'sent', 0);
  end if;
  v_has_geo := j.lat is not null and j.lng is not null and coalesce(j.geo_precision, '') <> 'none';
  a := public.job_args(j);

  if j.alert_stage = 0 then
    for r in
      select p.id, case when v_has_geo and m.mate_id is not null then public.distance_km(m.lat, m.lng, j.lat, j.lng) end as km
      from public.profiles p
      left join public.mate_areas m on m.mate_id = p.id
      where p.is_mate and p.id <> j.requester_id
        and not coalesce(p.suspended, false)
        and (not v_has_geo  -- 주소를 못 찾았으면 모두에게
             or (m.mate_id is not null and public.distance_km(m.lat, m.lng, j.lat, j.lng) <= public.job_alert_near_km()))
    loop
      perform public.notify(r.id, 'new_job', j.id, '/task/' || j.id,
        a || case when r.km is not null then jsonb_build_object('suburb', j.suburb || ' (' || round(r.km::numeric, 1) || ' km)') else '{}' end);
      n := n + 1;
    end loop;
    update public.jobs set alert_stage = case when v_has_geo then 1 else 2 end, alert_sent_at = now() where id = j.id;
    return jsonb_build_object('stage', case when v_has_geo then 1 else 2 end, 'sent', n);
  end if;

  -- 2단계: 30분 지났고 지원자가 없을 때만
  if j.alert_sent_at > now() - public.job_alert_expand_after()
     or exists (select 1 from public.applications x where x.job_id = j.id) then
    if exists (select 1 from public.applications x where x.job_id = j.id) then
      update public.jobs set alert_stage = 2 where id = j.id;  -- 지원자가 생겼으면 넓힐 필요 없음
    end if;
    return jsonb_build_object('stage', j.alert_stage, 'sent', 0);
  end if;

  for r in
    select p.id, case when m.mate_id is not null then public.distance_km(m.lat, m.lng, j.lat, j.lng) end as km
    from public.profiles p
    left join public.mate_areas m on m.mate_id = p.id
    where p.is_mate and p.id <> j.requester_id
      and not coalesce(p.suspended, false)
      and (m.mate_id is null  -- 알림 위치를 아직 안 정한 Mate
           or public.distance_km(m.lat, m.lng, j.lat, j.lng) > public.job_alert_near_km()
              and public.distance_km(m.lat, m.lng, j.lat, j.lng) <= public.job_alert_far_km())
  loop
    perform public.notify(r.id, 'new_job', j.id, '/task/' || j.id,
      a || case when r.km is not null then jsonb_build_object('suburb', j.suburb || ' (' || round(r.km::numeric, 1) || ' km)') else '{}' end);
    n := n + 1;
  end loop;
  update public.jobs set alert_stage = 2, alert_sent_at = now() where id = j.id;
  return jsonb_build_object('stage', 2, 'sent', n);
end $$;
revoke execute on function public.job_alert_round(uuid) from public, anon, authenticated;
grant execute on function public.job_alert_round(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 4) 부스트 알림 (푸시 토큰 조건 빼기)
-- ---------------------------------------------------------------------------
create or replace function public.boost_job(p_job uuid, p_cents int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  j public.jobs;
  r record;
  n int := 0;
  v_has_geo boolean;
  v_lang text;
  v_title text;
  v_body text;
  v_pay text;
  v_plus text;
  v_when text;
begin
  select * into j from public.jobs where id = p_job and requester_id = auth.uid() for update;
  if j.id is null then raise exception 'Job not found'; end if;
  if j.status <> 'open' or j.paid then raise exception 'This job is no longer open'; end if;
  if not (p_cents = any(public.boost_options())) or p_cents <= coalesce(j.boost_cents, 0) then
    raise exception 'Choose a higher boost';
  end if;
  if exists (select 1 from public.applications where job_id = j.id) then
    raise exception 'A Mate has already applied';
  end if;
  if now() < coalesce(j.boosted_at, j.created_at) + public.boost_wait() then
    raise exception 'BOOST_TOO_EARLY';
  end if;

  update public.jobs set boost_cents = p_cents, boosted_at = now(), alert_stage = 2, alert_sent_at = now()
   where id = j.id returning * into j;

  -- 20km 안의 Mate(주소를 지도에서 못 찾았으면 모두, 알림 위치를 안 정한 Mate 포함)에게 다시 알려요
  v_has_geo := j.lat is not null and j.lng is not null and coalesce(j.geo_precision, '') <> 'none';
  v_pay := 'A$' || (public.job_payout_cents(j) / 100.0)::numeric(10, 2);
  v_plus := 'A$' || (p_cents / 100);
  v_when := to_char(j.inspect_date, 'DD/MM') || ' ' || j.inspect_time;
  for r in
    select p.id, p.lang from public.profiles p
    left join public.mate_areas m on m.mate_id = p.id
    where p.is_mate and p.id <> j.requester_id and not coalesce(p.suspended, false)
      and (not v_has_geo or m.mate_id is null
           or public.distance_km(m.lat, m.lng, j.lat, j.lng) <= public.job_alert_boost_km())
  loop
    v_lang := coalesce(r.lang, 'en');
    if v_lang = 'ko' then
      v_title := format('금액이 %s 올랐어요', v_plus);
      v_body := format('%s · %s · 지금 %s 받을 수 있어요', j.suburb, v_when, v_pay);
    elsif v_lang = 'ja' then
      v_title := format('報酬が%sアップしました', v_plus);
      v_body := format('%s · %s · 今なら%s受け取れます', j.suburb, v_when, v_pay);
    elsif v_lang = 'zh' then
      v_title := format('报酬提高了 %s', v_plus);
      v_body := format('%s · %s · 现在可得 %s', j.suburb, v_when, v_pay);
    elsif v_lang = 'es' then
      v_title := format('¡El pago subió %s!', v_plus);
      v_body := format('%s · %s · Ahora ganas %s', j.suburb, v_when, v_pay);
    else
      v_title := format('Pay boosted by %s', v_plus);
      v_body := format('%s · %s · You''d now earn %s', j.suburb, v_when, v_pay);
    end if;
    insert into public.notifications (user_id, kind, job_id, title, body, url)
    values (r.id, 'job_boosted', j.id, v_title, v_body, '/task/' || j.id);
    n := n + 1;
  end loop;
  return jsonb_build_object('boost_cents', p_cents, 'sent', n);
end $$;
revoke execute on function public.boost_job(uuid, int) from anon, public;
grant execute on function public.boost_job(uuid, int) to authenticated;

-- ---------------------------------------------------------------------------
-- 5) 이메일: 새 의뢰·부스트 알림이 생기면 Resend로 메일 (Vault의 resend_api_key가 있을 때만)
-- ---------------------------------------------------------------------------
create or replace function public.app_url() returns text language sql immutable as $$ select 'https://app.inspectorentals.com.au' $$;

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
begin
  if new.kind not in ('new_job', 'job_boosted') then return new; end if;
  select decrypted_secret into v_key from vault.decrypted_secrets where name = 'resend_api_key';
  if coalesce(v_key, '') = '' then return new; end if;
  select u.email, coalesce(p.job_email, true), coalesce(p.lang, 'en') into v_to, v_on, v_lang
    from auth.users u join public.profiles p on p.id = u.id
   where u.id = new.user_id;
  if v_to is null or not v_on or v_to like '%@deleted.invalid' then return new; end if;

  v_link := public.app_url() || new.url;
  v_cta := case v_lang when 'ko' then '의뢰 보기' when 'ja' then '依頼を見る' when 'zh' then '查看委托' when 'es' then 'Ver solicitud' else 'View request' end;
  v_foot := case v_lang
    when 'ko' then '가까운 곳에 새 의뢰가 있어서 보내 드렸어요. 이메일 알림은 앱 > 일감 찾기 > 알림 위치에서 끌 수 있어요.'
    when 'ja' then '近くに新しい依頼があるためお送りしました。メール通知はアプリの「依頼を探す」> 通知エリアでオフにできます。'
    when 'zh' then '附近有新委托，所以通知你。可在应用「找委托」> 提醒位置中关闭邮件提醒。'
    when 'es' then 'Te avisamos porque hay una nueva solicitud cerca. Puedes desactivar los correos en la app > Buscar trabajos > zona de alertas.'
    else 'You''re getting this because there''s a new request near you. Turn off email alerts in the app under Browse jobs > alert area.' end;

  perform net.http_post(
    url := 'https://api.resend.com/emails',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_key),
    body := jsonb_build_object(
      'from', 'Inspecto <no-reply@mail.inspectorentals.com.au>',
      'to', jsonb_build_array(v_to),
      'subject', new.title || ' · ' || new.body,
      'text', new.title || E'\n' || new.body || E'\n\n' || v_cta || ': ' || v_link || E'\n\n' || v_foot,
      'html', '<div style="font-family:Arial,sans-serif;max-width:480px">'
        || '<h2 style="color:#0F6B5C;margin:0 0 8px">' || replace(replace(new.title, '<', '&lt;'), '>', '&gt;') || '</h2>'
        || '<p style="font-size:16px;margin:0 0 20px">' || replace(replace(new.body, '<', '&lt;'), '>', '&gt;') || '</p>'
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
