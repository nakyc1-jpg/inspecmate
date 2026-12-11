-- Standard 워크스루 영상 + Premium 영상통화 연락처 (2026-12-11)
-- Supabase 대시보드 > SQL Editor에 붙여넣고 Run 하세요. 여러 번 실행해도 괜찮습니다.
--
-- 1) 리포트 영상
--    * Standard·Premium 의뢰에서 Mate가 리포트에 1~3분 워크스루 영상 1개를 올립니다.
--    * 비공개 저장소 'report-videos'에 <의뢰 id>/<파일> 로 저장, 그 의뢰의 의뢰인과 Mate만 볼 수 있어요.
--    * 영상 1개 최대 50MB (Supabase 무료 요금제의 파일 한도). 길이 제한(3분 30초)은 앱에서 확인합니다.
-- 2) Premium 영상통화
--    * 결제 후 의뢰인이 "영상통화 받을 방법"(WhatsApp 또는 FaceTime + 번호/이메일)을 적어요.
--    * 채팅의 연락처 가리기 규칙은 그대로 두고, 이 연락처는 별도 표에 저장합니다.
--    * 담당 Mate에게만, 점검 전·점검 중(배정됨/현장 도착)에만 보입니다. 리포트가 제출되면 Mate에게서 숨겨져요.

-- ---------------------------------------------------------------------------
-- 1) 리포트 영상
-- ---------------------------------------------------------------------------
alter table public.reports add column if not exists video_path text;
alter table public.reports add column if not exists video_seconds int;

-- 예전 6개 인자 버전을 지우고 영상 인자(p_video, 없어도 됨)를 더한 버전으로 바꿉니다.
drop function if exists public.submit_report(uuid, jsonb, jsonb, jsonb, text, text);
create or replace function public.submit_report(
  p_job uuid, p_scores jsonb, p_notes jsonb, p_photos jsonb, p_summary text, p_app_link text,
  p_video jsonb default null  -- { "path": "<job_id>/<file>.mp4", "seconds": 95 }
) returns void
language plpgsql security definer set search_path = public as $$
declare v_path text := nullif(p_video->>'path', '');
begin
  if not exists (select 1 from public.jobs where id = p_job and mate_id = auth.uid() and status = 'checked_in') then
    raise exception 'cannot submit report';
  end if;
  -- 영상은 반드시 이 의뢰 폴더 안의 파일
  if v_path is not null and split_part(v_path, '/', 1) <> p_job::text then
    raise exception 'invalid video path';
  end if;
  insert into public.reports (job_id, mate_id, scores, notes, photos, summary, app_link, video_path, video_seconds)
  values (p_job, auth.uid(), p_scores, coalesce(p_notes, '{}'), coalesce(p_photos, '[]'), coalesce(p_summary, ''), coalesce(p_app_link, ''),
          v_path, case when v_path is null then null else least(greatest(coalesce((p_video->>'seconds')::numeric, 0), 0), 3600)::int end);
  update public.jobs set status = 'reported' where id = p_job;
end $$;
revoke execute on function public.submit_report(uuid, jsonb, jsonb, jsonb, text, text, jsonb) from anon, public;
grant execute on function public.submit_report(uuid, jsonb, jsonb, jsonb, text, text, jsonb) to authenticated;

-- 영상 저장소 (비공개, 50MB까지, 영상 파일만)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('report-videos', 'report-videos', false, 52428800,
        array['video/mp4', 'video/quicktime', 'video/webm', 'video/3gpp', 'video/x-m4v'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- 올리기: 담당 Mate가 현장 도착(체크인) 상태일 때 그 의뢰 폴더에만
drop policy if exists "assigned mate uploads report videos" on storage.objects;
create policy "assigned mate uploads report videos" on storage.objects for insert to authenticated with check (
  bucket_id = 'report-videos'
  and exists (select 1 from public.jobs j
              where j.id::text = (storage.foldername(name))[1] and j.mate_id = auth.uid() and j.status = 'checked_in')
);
-- 보기: 그 의뢰의 의뢰인과 Mate
drop policy if exists "requester and mate view report videos" on storage.objects;
create policy "requester and mate view report videos" on storage.objects for select to authenticated using (
  bucket_id = 'report-videos'
  and exists (select 1 from public.jobs j
              where j.id::text = (storage.foldername(name))[1] and (j.mate_id = auth.uid() or j.requester_id = auth.uid()))
);

-- ---------------------------------------------------------------------------
-- 2) Premium 영상통화 연락처
-- ---------------------------------------------------------------------------
create table if not exists public.call_contacts (
  job_id uuid primary key references public.jobs on delete cascade,
  requester_id uuid not null references public.profiles,
  app text not null check (app in ('whatsapp', 'facetime')),
  handle text not null check (char_length(btrim(handle)) between 3 and 100),
  updated_at timestamptz not null default now()
);
alter table public.call_contacts enable row level security;
revoke insert, update, delete on public.call_contacts from authenticated, anon;

drop policy if exists "call contact visible to requester and active mate" on public.call_contacts;
create policy "call contact visible to requester and active mate" on public.call_contacts for select to authenticated using (
  requester_id = auth.uid()
  or exists (select 1 from public.jobs j
             where j.id = job_id and j.mate_id = auth.uid() and j.paid and j.status in ('assigned', 'checked_in'))
);

-- 저장은 이 함수로만: 의뢰인 본인, Premium, 결제 완료, 점검 전·점검 중
create or replace function public.set_call_contact(p_job uuid, p_app text, p_handle text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.jobs where id = p_job and requester_id = auth.uid()
                 and tier = 'premium' and paid and status in ('assigned', 'checked_in')) then
    raise exception 'cannot set call contact';
  end if;
  if p_app not in ('whatsapp', 'facetime') or char_length(btrim(coalesce(p_handle, ''))) not between 3 and 100 then
    raise exception 'invalid call contact';
  end if;
  insert into public.call_contacts (job_id, requester_id, app, handle, updated_at)
  values (p_job, auth.uid(), p_app, btrim(p_handle), now())
  on conflict (job_id) do update set app = excluded.app, handle = excluded.handle, updated_at = now();
end $$;
revoke execute on function public.set_call_contact from anon, public;
grant execute on function public.set_call_contact to authenticated;

-- 앱이 바로 새로고침하도록 실시간 갱신에 추가 (이미 추가돼 있으면 건너뜀)
do $$ begin
  alter publication supabase_realtime add table public.call_contacts;
exception when duplicate_object then null; end $$;
