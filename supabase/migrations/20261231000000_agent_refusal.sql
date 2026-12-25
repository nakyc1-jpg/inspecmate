-- 중개인이 입장·촬영을 거부했을 때 (2026-12-25 YC 결정)
-- Supabase 대시보드 > SQL Editor에 붙여넣고 Run 하세요. 여러 번 실행해도 괜찮아요.
-- 먼저 필요한 것: supabase_cancel_reasons.sql (취소 이유). 대리 확인서·노쇼 SQL과 순서는 상관없어요.
--
-- 규칙
--   촬영만 거부 : 의뢰인 25% 환불, Mate는 나머지의 80% (Mate는 체크리스트·메모로 리포트 완성)
--   입장까지 거부: 의뢰인 100% 환불 + Mate에게 서비스 가격의 50% (Inspecto 부담)
--   - Mate가 GPS 체크인한 뒤에만 신고할 수 있고, 중개인 이름·부동산 회사·이유가 꼭 필요해요.
--   - 관리자가 승인해야 환불·지급돼요 (관리자 화면 > 중개인 거부 신고).
--   - 입장 거부 보상은 의뢰인·Mate 각각 90일에 1번. 두 번째부터는 관리자가 "중개인에게 확인했어요"를 체크해야 승인돼요.
--   - 같은 의뢰인·Mate가 전에도 거래했거나, 거부 신고가 처음이 아니면 관리자 화면에 "주의"가 떠요.
--   - Mate 잘못이 아니라서 노쇼 벌점에는 잡히지 않아요 (취소 이유 'agent_refused').

-- 취소 이유에 'agent_refused' 추가
alter table public.jobs drop constraint if exists jobs_cancel_reason_chk;
alter table public.jobs add constraint jobs_cancel_reason_chk
  check (cancel_reason is null or cancel_reason in ('client', 'client_late', 'mate', 'no_show', 'client_open', 'agent_refused'));

create table if not exists public.agent_refusals (
  job_id uuid primary key references public.jobs on delete cascade,
  mate_id uuid not null references public.profiles,
  requester_id uuid not null references public.profiles,
  kind text not null check (kind in ('filming', 'entry')),
  agent_name text not null check (char_length(btrim(agent_name)) between 2 and 100),
  agency text not null check (char_length(btrim(agency)) between 2 and 120),
  reason text not null check (char_length(btrim(reason)) between 5 and 1000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  agent_confirmed boolean not null default false,  -- 관리자가 중개인(회사)에게 확인했는지
  admin_note text not null default '',
  refund_cents int,
  mate_cents int,
  -- 입장 거부 보상 지급 (Inspecto 잔액에서 Mate에게): none / pending(정산 계정 준비 전) / paid / failed
  comp_status text not null default 'none' check (comp_status in ('none', 'pending', 'paid', 'failed')),
  comp_transfer_id text,
  comp_error text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index if not exists agent_refusals_mate_idx on public.agent_refusals (mate_id, created_at);
create index if not exists agent_refusals_requester_idx on public.agent_refusals (requester_id, created_at);
alter table public.agent_refusals enable row level security;
revoke insert, update, delete on public.agent_refusals from authenticated, anon;
grant select on public.agent_refusals to authenticated;

drop policy if exists "refusal visible to requester and mate" on public.agent_refusals;
create policy "refusal visible to requester and mate" on public.agent_refusals for select to authenticated using (
  requester_id = auth.uid() or mate_id = auth.uid() or public.is_admin()
);

-- Mate가 현장에서 신고 (체크인한 뒤, 리포트 제출 전)
create or replace function public.report_agent_refusal(p_job uuid, p_kind text, p_agent_name text, p_agency text, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare
  j public.jobs;
  r record;
  v_where text;
begin
  select * into j from public.jobs where id = p_job and mate_id = auth.uid() for update;
  if j.id is null then raise exception 'Job not found'; end if;
  if j.status <> 'checked_in' then raise exception 'REFUSAL_NEEDS_CHECKIN: check in at the property first'; end if;
  if p_kind not in ('filming', 'entry') then raise exception 'Unknown refusal type'; end if;
  if char_length(btrim(coalesce(p_agent_name, ''))) < 2 or char_length(btrim(coalesce(p_agency, ''))) < 2 then
    raise exception 'REFUSAL_AGENT: enter the agent''s name and agency';
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then raise exception 'REFUSAL_REASON: tell us what the agent said'; end if;
  if exists (select 1 from public.agent_refusals where job_id = j.id) then raise exception 'REFUSAL_EXISTS: already reported'; end if;

  insert into public.agent_refusals (job_id, mate_id, requester_id, kind, agent_name, agency, reason)
  values (j.id, j.mate_id, j.requester_id, p_kind, btrim(p_agent_name), btrim(p_agency), left(btrim(p_reason), 1000));

  -- 의뢰인에게 알림, 관리자에게 검토 요청
  v_where := j.address || ', ' || j.suburb;
  for r in select id, lang from public.profiles where id = j.requester_id loop
    insert into public.notifications (user_id, kind, job_id, title, body, url) values (r.id, 'agent_refusal', j.id,
      case coalesce(r.lang, 'en')
        when 'ko' then case p_kind when 'entry' then '중개인이 Mate의 입장을 거부했어요' else '중개인이 촬영을 거부했어요' end
        when 'ja' then case p_kind when 'entry' then '不動産会社がMateの入室を断りました' else '不動産会社が撮影を断りました' end
        when 'zh' then case p_kind when 'entry' then '中介拒绝了 Mate 进入' else '中介不允许拍摄' end
        when 'es' then case p_kind when 'entry' then 'El agente no dejó entrar a tu Mate' else 'El agente no permitió grabar' end
        else case p_kind when 'entry' then 'The agent refused entry to your Mate' else 'The agent refused filming' end end,
      case coalesce(r.lang, 'en')
        when 'ko' then format('%s · 확인한 뒤 환불 결과를 알려 드릴게요.', v_where)
        when 'ja' then format('%s · 確認のうえ、返金の結果をお知らせします。', v_where)
        when 'zh' then format('%s · 我们核实后会告诉你退款结果。', v_where)
        when 'es' then format('%s · Lo revisaremos y te avisaremos del reembolso.', v_where)
        else format('%s · We''ll review it and let you know about your refund.', v_where) end,
      '/job/' || j.id);
  end loop;
  insert into public.notifications (user_id, kind, job_id, title, body, url)
  select p.id, 'agent_refusal_admin', j.id, '중개인 거부 신고 (검토 필요)',
         format('%s · %s', v_where, case p_kind when 'entry' then '입장 거부' else '촬영 거부' end), '/admin-refusals'
  from public.profiles p where p.is_admin;
end $$;
revoke execute on function public.report_agent_refusal from anon, public;
grant execute on function public.report_agent_refusal to authenticated;

-- 관리자 목록 + 주의 표시 (관리자만)
drop function if exists public.admin_agent_refusals(int);
create or replace function public.admin_agent_refusals(p_limit int default 200)
returns table (
  job_id uuid, kind text, status text, agent_name text, agency text, reason text, created_at timestamptz, resolved_at timestamptz,
  agent_confirmed boolean, admin_note text, refund_cents int, mate_cents int, comp_status text, comp_error text,
  address text, inspect_date date, inspect_time text, listing_agent text, tier text, price_cents int, job_status text,
  requester_name text, requester_email text, mate_name text, mate_email text,
  checkin_at timestamptz, checkin_distance_m int, pay_status text, coupon text, paid_cents int,
  client_entry_90d int, mate_entry_90d int, pair_jobs int, client_refusals int, mate_refusals int
) language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  return query
  select r.job_id, r.kind, r.status, r.agent_name, r.agency, r.reason, r.created_at, r.resolved_at,
         r.agent_confirmed, r.admin_note, r.refund_cents, r.mate_cents, r.comp_status, r.comp_error,
         (j.address || ', ' || j.suburb), j.inspect_date, j.inspect_time, j.agent, j.tier, j.price_cents, j.status,
         rp.full_name, ru.email::text, mp.full_name, mu.email::text,
         j.checkin_at, j.checkin_distance_m::int, pay.status, pay.coupon, pay.amount_cents,
         -- 최근 90일 다른 입장 거부 (보상 받았거나 검토 중)
         (select count(*)::int from public.agent_refusals x where x.requester_id = r.requester_id and x.job_id <> r.job_id
            and x.kind = 'entry' and x.status in ('pending', 'approved') and x.created_at > r.created_at - interval '90 days'),
         (select count(*)::int from public.agent_refusals x where x.mate_id = r.mate_id and x.job_id <> r.job_id
            and x.kind = 'entry' and x.status in ('pending', 'approved') and x.created_at > r.created_at - interval '90 days'),
         -- 같은 의뢰인·Mate의 다른 거래
         (select count(*)::int from public.jobs y where y.requester_id = r.requester_id and y.mate_id = r.mate_id and y.id <> r.job_id),
         -- 거부 신고가 처음이 아닌지 (종류·결과 상관없이)
         (select count(*)::int from public.agent_refusals x where x.requester_id = r.requester_id and x.job_id <> r.job_id),
         (select count(*)::int from public.agent_refusals x where x.mate_id = r.mate_id and x.job_id <> r.job_id)
  from public.agent_refusals r
  join public.jobs j on j.id = r.job_id
  left join public.profiles rp on rp.id = r.requester_id
  left join auth.users ru on ru.id = r.requester_id
  left join public.profiles mp on mp.id = r.mate_id
  left join auth.users mu on mu.id = r.mate_id
  left join lateral (select p.status, p.coupon, p.amount_cents from public.payments p where p.job_id = r.job_id
                     order by p.created_at desc limit 1) pay on true
  order by (r.status = 'pending') desc, r.created_at desc
  limit greatest(1, least(coalesce(p_limit, 200), 1000));
end $$;
revoke execute on function public.admin_agent_refusals from anon, public;
grant execute on function public.admin_agent_refusals to authenticated;

-- 앱이 바로 새로고침하도록 실시간 갱신에 추가
do $$ begin
  alter publication supabase_realtime add table public.agent_refusals;
exception when duplicate_object then null; end $$;
