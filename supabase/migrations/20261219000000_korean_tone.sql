-- 한국어 알림 말투 다듬기 (부드러운 해요체로 통일).
-- 알림 문구만 바뀌고, 다른 동작은 그대로예요. 여러 번 실행해도 괜찮아요.
-- Supabase 대시보드 > SQL Editor에 붙여넣고 Run 하세요.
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
      when 'applied' then v_title := format('%s 님이 지원했어요', a->>'name'); v_body := format('%s 의뢰에서 Mate를 골라 주세요.', a->>'address');
      when 'booked' then v_title := '인스펙션이 배정됐어요'; v_body := format('%s · %s. 결제 완료, 리포트 확인 후 정산돼요.', a->>'address', a->>'when');
      when 'not_selected' then v_title := '다른 Mate가 선택됐어요'; v_body := format('%s 의뢰는 다른 Mate에게 배정됐어요. 다른 일감도 찾아보세요.', a->>'address');
      when 'checked_in' then v_title := 'Mate가 현장에 도착했어요'; v_body := format('%s 님이 %s 에 체크인했어요.', a->>'name', a->>'address');
      when 'reported' then v_title := '리포트가 도착했어요'; v_body := format('%s 리포트를 확인하고 확정해 주세요.', a->>'address');
      when 'completed' then v_title := '정산이 확정됐어요'; v_body := format('의뢰인이 %s 리포트를 확인했어요. 수익이 곧 지급돼요.', a->>'address');
      when 'disputed' then v_title := '의뢰인이 문제를 제기했어요'; v_body := format('%s 건은 확인될 때까지 정산이 보류돼요.', a->>'address');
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

