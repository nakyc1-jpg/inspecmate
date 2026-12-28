-- 의뢰를 고친 뒤 Mate에게 다시 확인받기 (2026-12-28 YC 승인)
-- 1) 결제 전: 날짜·시간·주소·서비스·침실 수가 바뀌면 지원한 Mate에게 "그래도 할 수 있나요?"를 물어요.
--    Mate는 "할 수 있어요"(reconfirm_application true) 또는 "지원 취소"(false)를 눌러요.
--    답하기 전에는 의뢰인 화면에 "확인 기다리는 중"으로 나오고, 그 Mate를 고를 수 없어요.
--    기타 요청사항·인원 같은 작은 수정은 예전처럼 알림만 보내요.
-- 2) 결제 뒤 날짜·시간 변경: 바로 바꾸지 않고 담당 Mate에게 물어요 (jobs.resched_*).
--    Mate가 "갈 수 있어요"면 일정이 바뀌고, "못 가요"면 의뢰인이 원래 일정으로 두기(clear_reschedule)
--    또는 취소하고 전액 환불(cancel-booking kind 'reschedule')을 골라요.
-- 3) 이 변경 안내들은 메일로도 보내요 (새 의뢰 메일을 꺼 둔 사람에게도).
-- 여러 번 실행해도 안전해요. cancel-booking 함수도 다시 배포해 주세요.

alter table public.applications add column if not exists reconfirm text[];
alter table public.jobs add column if not exists resched_date date;
alter table public.jobs add column if not exists resched_time text;
alter table public.jobs add column if not exists resched_state text;
alter table public.jobs add column if not exists resched_at timestamptz;
do $$ begin
  alter table public.jobs add constraint jobs_resched_state check (resched_state is null or resched_state in ('pending', 'declined'));
exception when duplicate_object then null; end $$;
grant update (reconfirm) on public.applications to service_role;
-- Mate가 새 일정에 못 간다고 해서 의뢰인이 취소 = 'reschedule' (전액 환불, Mate 기록 없음)
alter table public.jobs drop constraint if exists jobs_cancel_reason_chk;
alter table public.jobs add constraint jobs_cancel_reason_chk
  check (cancel_reason is null or cancel_reason in ('client', 'client_late', 'mate', 'no_show', 'client_open', 'agent_refused', 'reschedule'));

create or replace function public.update_job(p_job uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  j public.jobs;
  n public.jobs;
  v_paid boolean;
  v_today date := (now() at time zone 'Australia/Brisbane')::date;
  v_when_changed boolean;
  v_lang text;
  v_title text;
  v_body text;
  v_when text;
  r record;
  sent int := 0;
  v_keys text[] := '{}';
  v_resched boolean := false;
  v_withdrawn boolean := false;
  v_old_when text;
begin
  select * into j from public.jobs where id = p_job and requester_id = auth.uid() for update;
  if j.id is null then raise exception 'Job not found'; end if;
  if j.status not in ('open', 'assigned') then raise exception 'EDIT_LOCKED: this request can no longer be changed'; end if;
  v_paid := j.paid or j.status = 'assigned';

  n := j;
  if p ? 'address' then n.address := btrim(p->>'address'); end if;
  if p ? 'suburb' then n.suburb := btrim(p->>'suburb'); end if;
  if p ? 'rent' then n.rent := greatest(0, coalesce((p->>'rent')::int, 0)); end if;
  if p ? 'inspect_date' then n.inspect_date := (p->>'inspect_date')::date; end if;
  if p ? 'inspect_time' then n.inspect_time := p->>'inspect_time'; end if;
  if p ? 'agent' then n.agent := coalesce(p->>'agent', ''); end if;
  if p ? 'tier' then n.tier := p->>'tier'; end if;
  if p ? 'notes' then n.notes := left(coalesce(p->>'notes', ''), 2000); end if;
  if p ? 'property_type' then n.property_type := nullif(p->>'property_type', ''); end if;
  if p ? 'bedrooms' then n.bedrooms := (p->>'bedrooms')::smallint; end if;
  if p ? 'bathrooms' then n.bathrooms := (p->>'bathrooms')::smallint; end if;
  if p ? 'parking' then n.parking := (p->>'parking')::smallint; end if;
  if p ? 'priorities' then
    n.priorities := coalesce((select array_agg(x) from jsonb_array_elements_text(p->'priorities') x), '{}');
  end if;
  if p ? 'pref_lang' then n.pref_lang := nullif(p->>'pref_lang', ''); end if;
  if p ? 'adults' then n.adults := nullif((p->>'adults')::smallint, 0); end if;
  if p ? 'children' then n.children := nullif((p->>'children')::smallint, 0); end if;

  if n.address = '' or n.suburb = '' then raise exception 'Address and suburb are required'; end if;
  if n.inspect_date is distinct from j.inspect_date and n.inspect_date < v_today then
    raise exception 'The inspection date is in the past';
  end if;
  if not exists (select 1 from public.tiers where id = n.tier) then raise exception 'Unknown service'; end if;
  if n.tier = 'basic' then n.priorities := '{}'; end if;  -- Basic은 '꼭 확인할 것' 없음

  -- 결제 뒤 날짜·시간 변경 (2026-12-28 YC): 바로 바꾸지 않고 담당 Mate에게 먼저 물어봐요.
  -- Mate가 "갈 수 있어요"를 누르면 바뀌고, "못 가요"면 의뢰인이 원래 일정으로 두거나 전액 환불을 골라요.
  if v_paid and (n.inspect_date is distinct from j.inspect_date or n.inspect_time is distinct from j.inspect_time) then
    v_resched := true;
    n.resched_date := n.inspect_date; n.resched_time := n.inspect_time; n.resched_state := 'pending'; n.resched_at := now();
    n.inspect_date := j.inspect_date; n.inspect_time := j.inspect_time;
  elsif v_paid and (p ? 'inspect_date' or p ? 'inspect_time') then
    -- 원래 일정 그대로 다시 저장하면 변경 요청을 거둬요
    v_withdrawn := j.resched_state = 'pending';
    n.resched_date := null; n.resched_time := null; n.resched_state := null; n.resched_at := null;
  end if;

  -- 결제 뒤에는 금액·매물이 바뀌는 칸은 그대로
  if v_paid and (n.address is distinct from j.address or n.suburb is distinct from j.suburb
                 or n.tier is distinct from j.tier
                 or public.large_home_surcharge(n.bedrooms) <> coalesce(j.surcharge_cents, 0)) then
    raise exception 'EDIT_PAID_FIELD: address, service and bedrooms cannot change after payment';
  end if;

  -- 결제 전: 서비스·침실 수가 바뀌면 금액 다시 계산, 주소가 바뀌면 지도 좌표를 다시 찾게 비움
  if not v_paid then
    select price_cents into n.price_cents from public.tiers where id = n.tier;
    n.surcharge_cents := public.large_home_surcharge(n.bedrooms);
    if n.address is distinct from j.address or n.suburb is distinct from j.suburb then
      n.lat := null; n.lng := null; n.geo_precision := null;
    end if;
  end if;

  update public.jobs set
    address = n.address, suburb = n.suburb, rent = n.rent, inspect_date = n.inspect_date, inspect_time = n.inspect_time,
    agent = n.agent, tier = n.tier, notes = n.notes, property_type = n.property_type, bedrooms = n.bedrooms,
    bathrooms = n.bathrooms, parking = n.parking, priorities = n.priorities, pref_lang = n.pref_lang,
    adults = n.adults, children = n.children, price_cents = n.price_cents, surcharge_cents = n.surcharge_cents,
    lat = n.lat, lng = n.lng, geo_precision = n.geo_precision, edited_at = now(),
    resched_date = n.resched_date, resched_time = n.resched_time, resched_state = n.resched_state, resched_at = n.resched_at
  where id = j.id;

  -- 결제 전: 일정·주소·서비스·침실 수가 바뀌면 지원한 Mate에게 "그래도 할 수 있나요?" 다시 물어요.
  -- 답하기 전에는 의뢰인이 그 Mate를 고를 수 없어요 (jobs_reconfirm_guard).
  if not v_paid then
    if n.inspect_date is distinct from j.inspect_date or n.inspect_time is distinct from j.inspect_time then v_keys := array_append(v_keys, 'when'); end if;
    if n.address is distinct from j.address or n.suburb is distinct from j.suburb then v_keys := array_append(v_keys, 'address'); end if;
    if n.tier is distinct from j.tier then v_keys := array_append(v_keys, 'tier'); end if;
    if n.bedrooms is distinct from j.bedrooms then v_keys := array_append(v_keys, 'bedrooms'); end if;
    if cardinality(v_keys) > 0 then
      update public.applications a
         set reconfirm = (select array_agg(distinct x order by x) from unnest(coalesce(a.reconfirm, '{}') || v_keys) x)
       where a.job_id = j.id;
    end if;
  end if;

  -- 알림: 결제 뒤 = 담당 Mate, 결제 전 = 지원한 Mate들
  v_when_changed := n.inspect_date is distinct from j.inspect_date or n.inspect_time is distinct from j.inspect_time;
  v_when := to_char(coalesce(n.resched_date, n.inspect_date), 'DD/MM') || ' ' || coalesce(n.resched_time, n.inspect_time);
  v_old_when := to_char(j.inspect_date, 'DD/MM') || ' ' || j.inspect_time;
  for r in
    select p2.id, p2.lang from public.profiles p2
    where (v_paid and p2.id = j.mate_id)
       or (not v_paid and p2.id in (select a.mate_id from public.applications a where a.job_id = j.id))
  loop
    v_lang := coalesce(r.lang, 'en');
    if v_resched then
      -- 결제 뒤 일정 변경 요청
      v_title := case v_lang when 'ko' then '의뢰인이 일정을 바꾸고 싶어해요' when 'ja' then '依頼者が日時の変更を希望しています'
        when 'zh' then '委托人想改时间' when 'es' then 'El cliente quiere cambiar la fecha' else 'The client wants a new time' end;
      v_body := case v_lang
        when 'ko' then format('%s · %s → %s. 갈 수 있는지 앱에서 알려 주세요.', n.suburb, v_old_when, v_when)
        when 'ja' then format('%s · %s → %s。行けるかアプリで知らせてください。', n.suburb, v_old_when, v_when)
        when 'zh' then format('%s · %s → %s。请在应用里告诉对方能否前往。', n.suburb, v_old_when, v_when)
        when 'es' then format('%s · %s → %s. Indica en la app si puedes ir.', n.suburb, v_old_when, v_when)
        else format('%s · %s → %s. Let them know in the app if you can make it.', n.suburb, v_old_when, v_when) end;
      insert into public.notifications (user_id, kind, job_id, title, body, url)
      values (r.id, 'reschedule_request', j.id, v_title, v_body, '/task/' || j.id);
    elsif v_withdrawn then
      v_title := case v_lang when 'ko' then '일정 변경 요청이 취소됐어요' when 'ja' then '日時変更のリクエストが取り消されました'
        when 'zh' then '改期请求已撤回' when 'es' then 'Se retiró el cambio de fecha' else 'Time change withdrawn' end;
      v_body := n.suburb || ' · ' || v_old_when;
      insert into public.notifications (user_id, kind, job_id, title, body, url)
      values (r.id, 'job_updated', j.id, v_title, v_body, '/task/' || j.id);
    elsif cardinality(v_keys) > 0 then
      -- 결제 전 중요한 변경: 지원한 Mate에게 다시 확인
      v_title := case v_lang when 'ko' then '의뢰 내용이 바뀌었어요. 그래도 할 수 있나요?' when 'ja' then '依頼内容が変わりました。引き続き対応できますか？'
        when 'zh' then '委托内容有变动，还能接吗？' when 'es' then 'La solicitud cambió. ¿Aún puedes hacerla?' else 'The request changed. Can you still do it?' end;
      v_body := case v_lang
        when 'ko' then format('%s · %s. 앱에서 "할 수 있어요" 또는 "지원 취소"를 눌러 주세요. 답하기 전에는 선택될 수 없어요.', n.suburb, v_when)
        when 'ja' then format('%s · %s。アプリで「対応できます」か「応募を取り消す」を押してください。回答するまで選ばれません。', n.suburb, v_when)
        when 'zh' then format('%s · %s。请在应用里点「可以」或「取消申请」。回答前不会被选中。', n.suburb, v_when)
        when 'es' then format('%s · %s. Toca "Sí, puedo" o "Retirar" en la app. Hasta que respondas no te pueden elegir.', n.suburb, v_when)
        else format('%s · %s. Tap "Yes, I can" or "Withdraw" in the app. You can''t be picked until you answer.', n.suburb, v_when) end;
      insert into public.notifications (user_id, kind, job_id, title, body, url)
      values (r.id, 'job_reconfirm', j.id, v_title, v_body, '/task/' || j.id);
    else
      if v_lang = 'ko' then
        v_title := '의뢰 내용이 바뀌었어요';
        v_body := format('%s · 의뢰인이 내용을 고쳤어요. 확인해 주세요.', n.suburb);
      elsif v_lang = 'ja' then
        v_title := '依頼内容が変更されました';
        v_body := format('%s · 依頼者が内容を変更しました。確認してください。', n.suburb);
      elsif v_lang = 'zh' then
        v_title := '委托内容有变动';
        v_body := format('%s · 委托人修改了内容，请查看。', n.suburb);
      elsif v_lang = 'es' then
        v_title := 'La solicitud cambió';
        v_body := format('%s · El cliente cambió la solicitud. Revísala.', n.suburb);
      else
        v_title := 'Request updated';
        v_body := format('%s · The client updated the request. Take a look.', n.suburb);
      end if;
      insert into public.notifications (user_id, kind, job_id, title, body, url)
      values (r.id, 'job_updated', j.id, v_title, v_body, '/task/' || j.id);
    end if;
    sent := sent + 1;
  end loop;

  return jsonb_build_object('notified', sent, 'reschedule', v_resched, 'reconfirm', cardinality(v_keys) > 0);
end $$;
revoke execute on function public.update_job(uuid, jsonb) from anon, public;
grant execute on function public.update_job(uuid, jsonb) to authenticated;

-- Mate: 바뀐 내용으로도 할 수 있는지 답하기 (false = 지원 취소)
create or replace function public.reconfirm_application(p_job uuid, p_ok boolean) returns void
language plpgsql security definer set search_path = public as $$
declare j public.jobs; v_lang text; v_name text;
begin
  select * into j from public.jobs where id = p_job;
  if j.id is null or not exists (select 1 from public.applications where job_id = p_job and mate_id = auth.uid()) then
    raise exception 'Application not found';
  end if;
  if p_ok then
    update public.applications set reconfirm = null where job_id = p_job and mate_id = auth.uid();
  else
    delete from public.applications where job_id = p_job and mate_id = auth.uid();
  end if;
  if j.status = 'open' then
    select coalesce(lang, 'en') into v_lang from public.profiles where id = j.requester_id;
    select coalesce(nullif(split_part(full_name, ' ', 1), ''), 'Mate') into v_name from public.profiles where id = auth.uid();
    insert into public.notifications (user_id, kind, job_id, title, body, url)
    values (j.requester_id, 'applicant_reconfirmed', j.id,
      case when p_ok then case v_lang when 'ko' then format('%s님이 바뀐 내용으로도 할 수 있대요', v_name)
          when 'ja' then format('%sさんは変更後も対応できます', v_name) when 'zh' then format('%s 表示改后也可以', v_name)
          when 'es' then format('%s aún puede hacerlo', v_name) else format('%s can still do it', v_name) end
        else case v_lang when 'ko' then format('%s님이 지원을 취소했어요', v_name)
          when 'ja' then format('%sさんが応募を取り消しました', v_name) when 'zh' then format('%s 取消了申请', v_name)
          when 'es' then format('%s retiró su solicitud', v_name) else format('%s withdrew', v_name) end end,
      j.suburb || ' · ' || to_char(j.inspect_date, 'DD/MM') || ' ' || j.inspect_time, '/job/' || j.id);
  end if;
end $$;
revoke execute on function public.reconfirm_application(uuid, boolean) from anon, public;
grant execute on function public.reconfirm_application(uuid, boolean) to authenticated;

-- 의뢰인이 Mate를 고를 때 (묶음권 예약·앱에서 바로 바꾸기) 확인 안 한 Mate는 막아요.
-- 카드 결제는 create-checkout 함수가 먼저 막고, Stripe 결제 완료 처리(서버)는 막지 않아요.
create or replace function public.jobs_reconfirm_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and new.mate_id is not null and new.mate_id is distinct from old.mate_id
     and exists (select 1 from public.applications a where a.job_id = new.id and a.mate_id = new.mate_id and a.reconfirm is not null) then
    raise exception 'MATE_RECONFIRM: this Mate has not confirmed the changes yet';
  end if;
  return new;
end $$;
revoke execute on function public.jobs_reconfirm_guard() from anon, authenticated, public;
drop trigger if exists jobs_reconfirm_guard on public.jobs;
create trigger jobs_reconfirm_guard before update of mate_id on public.jobs
  for each row execute function public.jobs_reconfirm_guard();

-- 담당 Mate: 일정 변경 요청에 답하기
create or replace function public.reply_reschedule(p_job uuid, p_ok boolean) returns void
language plpgsql security definer set search_path = public as $$
declare j public.jobs; v_lang text; v_when text;
begin
  select * into j from public.jobs where id = p_job and mate_id = auth.uid() for update;
  if j.id is null then raise exception 'Job not found'; end if;
  if j.resched_state is distinct from 'pending' or j.status <> 'assigned' then raise exception 'RESCHEDULE_GONE'; end if;
  v_when := to_char(j.resched_date, 'DD/MM') || ' ' || j.resched_time;
  if p_ok then
    if j.resched_date < (now() at time zone 'Australia/Brisbane')::date then raise exception 'The new date is in the past'; end if;
    update public.jobs set inspect_date = j.resched_date, inspect_time = j.resched_time,
      resched_date = null, resched_time = null, resched_state = null, resched_at = null, reminded_at = null, edited_at = now()
     where id = j.id;
  else
    update public.jobs set resched_state = 'declined' where id = j.id;
  end if;
  select coalesce(lang, 'en') into v_lang from public.profiles where id = j.requester_id;
  insert into public.notifications (user_id, kind, job_id, title, body, url)
  values (j.requester_id, 'reschedule_reply', j.id,
    case when p_ok then case v_lang when 'ko' then '새 일정으로 바뀌었어요' when 'ja' then '新しい日時に変更されました'
        when 'zh' then '已改到新时间' when 'es' then 'Nueva fecha confirmada' else 'New time confirmed' end
      else case v_lang when 'ko' then 'Mate가 새 일정엔 못 가요' when 'ja' then 'Mateは新しい日時に行けません'
        when 'zh' then 'Mate 无法在新时间前往' when 'es' then 'Tu Mate no puede en la nueva fecha' else 'Your Mate can''t make the new time' end end,
    case when p_ok then j.suburb || ' · ' || v_when
      else case v_lang
        when 'ko' then format('%s · 원래 일정(%s)으로 두거나, 취소하고 전액 환불받을 수 있어요.', j.suburb, to_char(j.inspect_date, 'DD/MM') || ' ' || j.inspect_time)
        when 'ja' then format('%s · 元の日時（%s）のままにするか、キャンセルして全額返金を受けられます。', j.suburb, to_char(j.inspect_date, 'DD/MM') || ' ' || j.inspect_time)
        when 'zh' then format('%s · 可以保留原时间（%s），或取消并全额退款。', j.suburb, to_char(j.inspect_date, 'DD/MM') || ' ' || j.inspect_time)
        when 'es' then format('%s · Puedes mantener la fecha original (%s) o cancelar con reembolso total.', j.suburb, to_char(j.inspect_date, 'DD/MM') || ' ' || j.inspect_time)
        else format('%s · Keep the original time (%s), or cancel for a full refund.', j.suburb, to_char(j.inspect_date, 'DD/MM') || ' ' || j.inspect_time) end end,
    '/job/' || j.id);
end $$;
revoke execute on function public.reply_reschedule(uuid, boolean) from anon, public;
grant execute on function public.reply_reschedule(uuid, boolean) to authenticated;

-- 의뢰인: 일정 변경 요청 거두기 / Mate가 못 간다고 한 뒤 원래 일정으로 진행
create or replace function public.clear_reschedule(p_job uuid) returns void
language plpgsql security definer set search_path = public as $$
declare j public.jobs; v_lang text;
begin
  select * into j from public.jobs where id = p_job and requester_id = auth.uid() for update;
  if j.id is null then raise exception 'Job not found'; end if;
  if j.resched_state is null then return; end if;
  update public.jobs set resched_date = null, resched_time = null, resched_state = null, resched_at = null where id = j.id;
  if j.resched_state = 'pending' and j.mate_id is not null then
    select coalesce(lang, 'en') into v_lang from public.profiles where id = j.mate_id;
    insert into public.notifications (user_id, kind, job_id, title, body, url)
    values (j.mate_id, 'job_updated', j.id,
      case v_lang when 'ko' then '일정 변경 요청이 취소됐어요' when 'ja' then '日時変更のリクエストが取り消されました'
        when 'zh' then '改期请求已撤回' when 'es' then 'Se retiró el cambio de fecha' else 'Time change withdrawn' end,
      j.suburb || ' · ' || to_char(j.inspect_date, 'DD/MM') || ' ' || j.inspect_time, '/task/' || j.id);
  end if;
end $$;
revoke execute on function public.clear_reschedule(uuid) from anon, public;
grant execute on function public.clear_reschedule(uuid) to authenticated;

-- 변경 안내 메일 (앱 알림과 같은 글). 새 의뢰 메일을 꺼 둔 사람에게도 보내요.
create or replace function public.send_change_email() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare v_key text; v_to text; v_lang text; v_link text; v_cta text; v_foot text;
begin
  if new.kind not in ('job_reconfirm', 'reschedule_request', 'reschedule_reply') then return new; end if;
  select decrypted_secret into v_key from vault.decrypted_secrets where name = 'resend_api_key';
  if coalesce(v_key, '') = '' then return new; end if;
  select u.email, coalesce(p.lang, 'en') into v_to, v_lang from auth.users u join public.profiles p on p.id = u.id where u.id = new.user_id;
  if v_to is null or v_to like '%@deleted.invalid' then return new; end if;
  v_link := public.app_url() || new.url;
  v_cta := case v_lang when 'ko' then '앱에서 답하기' when 'ja' then 'アプリで回答する' when 'zh' then '在应用里回复' when 'es' then 'Responder en la app' else 'Reply in the app' end;
  if new.kind = 'reschedule_reply' then
    v_cta := case v_lang when 'ko' then '의뢰 보기' when 'ja' then '依頼を見る' when 'zh' then '查看委托' when 'es' then 'Ver solicitud' else 'View request' end;
  end if;
  v_foot := case v_lang
    when 'ko' then '지원했거나 맡은 인스펙션의 변경 안내라서 보내 드렸어요.'
    when 'ja' then '応募中または担当の内見の変更のお知らせです。'
    when 'zh' then '这是你申请或负责的看房的变动通知。'
    when 'es' then 'Te escribimos por un cambio en una inspección que solicitaste o tienes a tu cargo.'
    else 'You''re getting this because an inspection you applied for or booked has changed.' end;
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
  raise warning 'change email failed: %', sqlerrm;
  return new;
end $$;
revoke execute on function public.send_change_email() from anon, authenticated, public;
drop trigger if exists notifications_send_change_email on public.notifications;
create trigger notifications_send_change_email after insert on public.notifications
  for each row execute function public.send_change_email();
