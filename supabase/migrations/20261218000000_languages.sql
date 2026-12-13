-- 언어 5개 (영어·한국어·일본어·중국어 간체·스페인어): 저장되는 언어 + 알림 문구
-- 실행: Supabase 대시보드 → SQL Editor → 이 파일 전체 붙여넣기 → Run (여러 번 실행해도 괜찮아요)
-- 먼저 supabase_chat_push.sql, supabase_chat_photos.sql, supabase_disputes_v2.sql 이 실행돼 있어야 해요.
-- 일본어·중국어·스페인어 문구는 참고용 번역이에요. 출시 전에 원어민 검토를 권해요.

-- 1) 저장할 수 있는 언어: en, ko → en, ko, ja, zh, es
do $$
declare c text;
begin
  for c in select con.conname from pg_constraint con
            join pg_class rel on rel.oid = con.conrelid
            join pg_namespace n on n.oid = rel.relnamespace
           where n.nspname = 'public' and rel.relname = 'profiles' and con.contype = 'c'
             and pg_get_constraintdef(con.oid) ilike '%lang%' loop
    execute format('alter table public.profiles drop constraint %I', c);
  end loop;
end $$;
alter table public.profiles add constraint profiles_lang_check check (lang in ('en', 'ko', 'ja', 'zh', 'es'));

-- 2) 알림 문구 (받는 사람의 언어로). p_args: name, address, when 등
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
  elsif v_lang = 'ja' then
    case p_kind
      when 'new_job' then v_title := '新しい内見依頼'; v_body := format('%s · %s · %s', a->>'suburb', a->>'when', a->>'price');
      when 'applied' then v_title := format('%sさんが応募しました', a->>'name'); v_body := format('%s の依頼でMateを選んでください。', a->>'address');
      when 'booked' then v_title := '内見が決まりました'; v_body := format('%s · %s。支払い済みで、レポート確定まで預かります。', a->>'address', a->>'when');
      when 'not_selected' then v_title := '別のMateが選ばれました'; v_body := format('%s は別のMateに決まりました。他の依頼も見てみてください。', a->>'address');
      when 'checked_in' then v_title := 'Mateが現地に着きました'; v_body := format('%sさんが %s でチェックインしました。', a->>'name', a->>'address');
      when 'reported' then v_title := 'レポートが届きました'; v_body := format('%s のレポートを確認して確定してください。', a->>'address');
      when 'completed' then v_title := '支払いが確定しました'; v_body := format('依頼者が %s のレポートを確定しました。報酬が支払われます。', a->>'address');
      when 'disputed' then v_title := '依頼者が問題を報告しました'; v_body := format('%s の報酬は解決まで保留されます。', a->>'address');
      when 'cancelled' then v_title := '依頼がキャンセルされました'; v_body := format('応募した %s の依頼がキャンセルされました。', a->>'address');
      when 'message' then v_title := a->>'name'; v_body := a->>'text';
      else return;
    end case;
  elsif v_lang = 'zh' then
    case p_kind
      when 'new_job' then v_title := '新的看房委托'; v_body := format('%s · %s · %s', a->>'suburb', a->>'when', a->>'price');
      when 'applied' then v_title := format('%s已申请', a->>'name'); v_body := format('请为 %s 选择 Mate。', a->>'address');
      when 'booked' then v_title := '您已被预约'; v_body := format('%s · %s。已付款,确认报告前由平台暂扣。', a->>'address', a->>'when');
      when 'not_selected' then v_title := '委托人选择了其他 Mate'; v_body := format('%s 已交给其他 Mate。看看其他委托吧。', a->>'address');
      when 'checked_in' then v_title := 'Mate 已到现场'; v_body := format('%s已在 %s 签到。', a->>'name', a->>'address');
      when 'reported' then v_title := '报告已送达'; v_body := format('请查看 %s 的报告并确认。', a->>'address');
      when 'completed' then v_title := '款项已放出'; v_body := format('委托人已确认 %s 的报告。您的收入正在支付中。', a->>'address');
      when 'disputed' then v_title := '委托人报告了问题'; v_body := format('%s 的收入在问题解决前暂扣。', a->>'address');
      when 'cancelled' then v_title := '委托已取消'; v_body := format('您申请的 %s 已取消。', a->>'address');
      when 'message' then v_title := a->>'name'; v_body := a->>'text';
      else return;
    end case;
  elsif v_lang = 'es' then
    case p_kind
      when 'new_job' then v_title := 'Nueva solicitud de inspección'; v_body := format('%s · %s · %s', a->>'suburb', a->>'when', a->>'price');
      when 'applied' then v_title := format('%s se postuló', a->>'name'); v_body := format('Elige a tu Mate para %s.', a->>'address');
      when 'booked' then v_title := 'Tienes una reserva'; v_body := format('%s · %s. Pagado y retenido hasta que se confirme el informe.', a->>'address', a->>'when');
      when 'not_selected' then v_title := 'Eligieron a otro Mate'; v_body := format('%s fue para otro Mate. Mira otros trabajos.', a->>'address');
      when 'checked_in' then v_title := 'Tu Mate está en el lugar'; v_body := format('%s hizo check-in en %s.', a->>'name', a->>'address');
      when 'reported' then v_title := 'Tu informe está listo'; v_body := format('Revisa el informe de %s y confírmalo.', a->>'address');
      when 'completed' then v_title := 'Pago liberado'; v_body := format('El cliente confirmó %s. Tu pago está en camino.', a->>'address');
      when 'disputed' then v_title := 'El cliente reportó un problema'; v_body := format('El pago de %s queda retenido hasta que se resuelva.', a->>'address');
      when 'cancelled' then v_title := 'Solicitud cancelada'; v_body := format('%s, a la que te postulaste, se canceló.', a->>'address');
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
  values (p_user, p_kind, p_job, coalesce(v_title, 'Inspecto'), coalesce(v_body, ''), coalesce(p_url, '/'));
end $$;
revoke execute on function public.notify from anon, authenticated, public;

-- 3) 사진 메시지 알림: 글이 없으면 "📷 사진" / "📷 Photo" / "📷 写真" / "📷 照片" / "📷 Foto"
create or replace function public.on_message() returns trigger
language plpgsql security definer set search_path = public as $$
declare j public.jobs; v_name text; v_to uuid; v_lang text; v_text text;
begin
  select * into j from public.jobs where id = new.job_id;
  v_to := case when new.sender_id = j.requester_id then j.mate_id else j.requester_id end;
  select full_name into v_name from public.profiles where id = new.sender_id;
  select lang into v_lang from public.profiles where id = v_to;
  v_text := btrim(new.body);
  if v_text = '' then
    v_text := case v_lang when 'ko' then '📷 사진' when 'ja' then '📷 写真' when 'zh' then '📷 照片' when 'es' then '📷 Foto' else '📷 Photo' end;
  elsif new.image_path is not null then
    v_text := '📷 ' || v_text;
  end if;
  perform public.notify(v_to, 'message', j.id, '/chat/' || j.id, jsonb_build_object(
    'name', coalesce(nullif(v_name, ''), 'Inspecto'),
    'text', case when char_length(v_text) > 140 then left(v_text, 139) || '…' else v_text end
  ));
  return new;
exception when others then
  raise warning 'notify failed: %', sqlerrm;
  return new;
end $$;

-- 4) 문제 제기 알림: 부르는 쪽(보완 요청·보완 제출)은 그대로 두고, 일본어·중국어·스페인어는 여기서 만듭니다.
--    (관리자용 알림은 영어/한국어만)
create or replace function public.dispute_notify(p_user uuid, p_kind text, p_job uuid, p_url text,
  p_title_ko text, p_body_ko text, p_title_en text, p_body_en text)
returns void
language plpgsql security definer set search_path = public as $$
declare v_lang text; v_title text; v_body text; v_addr text; v_due text;
begin
  if p_user is null then return; end if;
  select lang into v_lang from public.profiles where id = p_user;
  v_lang := coalesce(v_lang, 'en');
  v_title := case when v_lang = 'ko' then p_title_ko else p_title_en end;
  v_body := case when v_lang = 'ko' then p_body_ko else p_body_en end;

  if v_lang in ('ja', 'zh', 'es') then
    select address into v_addr from public.jobs where id = p_job;
    select to_char(fix_due_at at time zone 'Australia/Brisbane', case when v_lang = 'es' then 'DD/MM HH24:MI' else 'MM/DD HH24:MI' end)
      into v_due from public.disputes where job_id = p_job;
    v_addr := coalesce(v_addr, ''); v_due := coalesce(v_due, '');
    if p_title_en = 'Please update your report' then
      v_title := case v_lang when 'ja' then 'レポートの追記をお願いします' when 'zh' then '请补充您的报告' else 'Por favor, actualiza tu informe' end;
      v_body := case v_lang
        when 'ja' then format('%s のレポートに不足している内容を %s までに追加してください。', v_addr, v_due)
        when 'zh' then format('请在 %s 前把缺少的内容补充到 %s 的报告中。', v_due, v_addr)
        else format('Añade lo que falta al informe de %s antes del %s.', v_addr, v_due) end;
    elsif p_title_en = 'We asked the Mate to fix the report' then
      v_title := case v_lang when 'ja' then 'Mateにレポートの追記を依頼しました' when 'zh' then '我们已请 Mate 补充报告' else 'Pedimos al Mate que corrija el informe' end;
      v_body := case v_lang
        when 'ja' then format('%s のレポートの不足分をMateが追加します。', v_addr)
        when 'zh' then format('Mate 会补充 %s 报告中缺少的内容。', v_addr)
        else format('Tu Mate añadirá lo que falta al informe de %s.', v_addr) end;
    elsif p_title_en = 'Your Mate updated the report' then
      v_title := case v_lang when 'ja' then 'Mateがレポートを追記しました' when 'zh' then 'Mate 已补充报告' else 'Tu Mate actualizó el informe' end;
      v_body := case v_lang
        when 'ja' then format('%s の追記内容をご確認ください。運営チームが再確認します。', v_addr)
        when 'zh' then format('请查看 %s 的补充内容。我们的团队会再次审核。', v_addr)
        else format('Mira lo que se añadió para %s. Nuestro equipo lo revisará de nuevo.', v_addr) end;
    end if;
  end if;

  insert into public.notifications (user_id, kind, job_id, title, body, url)
  values (p_user, p_kind, p_job, v_title, v_body, p_url);
exception when others then
  raise warning 'dispute notify failed: %', sqlerrm;
end $$;
revoke execute on function public.dispute_notify from anon, authenticated, public;

select 'languages ready' as result;
