-- 일정 변경이 거절된 뒤 취소할 때 환불 기준 (2026-12-28 YC)
-- 원래 인스펙션 24시간 전보다 먼저 변경을 요청했으면 전액 환불, 24시간 안에 요청했으면 보통 취소처럼 75% 환불·25% Mate.
-- 기준은 '변경을 요청한 시각'이에요 (Mate 답이 늦어도 의뢰인이 손해 보지 않게). 환불 계산은 cancel-booking 함수가 해요.
-- 이 SQL은 Mate가 "못 가요"를 눌렀을 때 의뢰인에게 가는 안내 글만 바꿔요. 여러 번 실행해도 안전해요.

-- 담당 Mate: 일정 변경 요청에 답하기
create or replace function public.reply_reschedule(p_job uuid, p_ok boolean) returns void
language plpgsql security definer set search_path = public as $$
declare j public.jobs; v_lang text; v_when text; v_late boolean; v_orig text;
begin
  select * into j from public.jobs where id = p_job and mate_id = auth.uid() for update;
  if j.id is null then raise exception 'Job not found'; end if;
  if j.resched_state is distinct from 'pending' or j.status <> 'assigned' then raise exception 'RESCHEDULE_GONE'; end if;
  v_when := to_char(j.resched_date, 'DD/MM') || ' ' || j.resched_time;
  v_orig := to_char(j.inspect_date, 'DD/MM') || ' ' || j.inspect_time;
  -- 원래 인스펙션 24시간 안에 변경을 요청했으면 취소 때 75% 환불 (cancel-booking과 같은 기준)
  v_late := ((j.inspect_date + j.inspect_time::time) at time zone 'Australia/Brisbane') - coalesce(j.resched_at, now()) < interval '24 hours';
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
      when v_late then case v_lang
        when 'ko' then format('%s · 원래 일정(%s)으로 두거나, 취소할 수 있어요. 24시간 안에 바꾸려던 거라 취소하면 75%%가 환불돼요.', j.suburb, v_orig)
        when 'ja' then format('%s · 元の日時（%s）のままにするか、キャンセルできます。24時間以内の変更だったため、キャンセルすると75%%返金です。', j.suburb, v_orig)
        when 'zh' then format('%s · 可以保留原时间（%s）或取消。因是在24小时内改期，取消将退款75%%。', j.suburb, v_orig)
        when 'es' then format('%s · Mantén la fecha original (%s) o cancela. Como el cambio fue a menos de 24 h, se reembolsa el 75%%.', j.suburb, v_orig)
        else format('%s · Keep the original time (%s), or cancel. As you asked within 24 hours, cancelling refunds 75%%.', j.suburb, v_orig) end
      else case v_lang
        when 'ko' then format('%s · 원래 일정(%s)으로 두거나, 취소하고 전액 환불받을 수 있어요.', j.suburb, v_orig)
        when 'ja' then format('%s · 元の日時（%s）のままにするか、キャンセルして全額返金を受けられます。', j.suburb, v_orig)
        when 'zh' then format('%s · 可以保留原时间（%s），或取消并全额退款。', j.suburb, v_orig)
        when 'es' then format('%s · Puedes mantener la fecha original (%s) o cancelar con reembolso total.', j.suburb, v_orig)
        else format('%s · Keep the original time (%s), or cancel for a full refund.', j.suburb, v_orig) end end,
    '/job/' || j.id);
end $$;
revoke execute on function public.reply_reschedule(uuid, boolean) from anon, public;
grant execute on function public.reply_reschedule(uuid, boolean) to authenticated;
