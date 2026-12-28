-- Mate 수익 화면: 의뢰인이 24시간 안에 취소해서 Mate가 받는 25% 보상 (2026-12-28 YC)
-- Mate는 payments 표를 직접 못 읽어서(결제 정보 보호) 금액과 지급 상태만 돌려줘요.
-- 실행: SQL Editor에 붙여넣고 Run. 여러 번 실행해도 안전해요.
create or replace function public.my_cancel_payouts()
returns table (job_id uuid, payout_cents int, status text)
language sql stable security definer set search_path = public as $$
  select p.job_id, p.payout_cents, p.status
    from public.payments p
    join public.jobs j on j.id = p.job_id
   where j.mate_id = auth.uid()
     and j.status = 'cancelled'
     and j.cancel_reason = 'client_late'
     and p.status in ('held', 'release_pending', 'released')
     and coalesce(p.payout_cents, 0) > 0
$$;
revoke execute on function public.my_cancel_payouts() from anon, public;
grant execute on function public.my_cancel_payouts() to authenticated;
