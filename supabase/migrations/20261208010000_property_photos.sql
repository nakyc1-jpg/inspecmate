-- 의뢰 카드에 보이는 집 사진 (2026-12-08)
-- - photo_url: 매물 링크에서 자동으로 가져온 대표 사진 주소 (https)
-- - photo_path: 의뢰인이 직접 올린 사진 (Storage 'property-photos' 버킷, 경로는 '<의뢰인 id>/<파일>')
-- 여러 번 실행해도 안전합니다.

alter table public.jobs add column if not exists photo_url text;
alter table public.jobs add column if not exists photo_path text;
alter table public.jobs drop constraint if exists jobs_photo_url_https;
alter table public.jobs add constraint jobs_photo_url_https check (photo_url is null or photo_url ~ '^https://\S+$');
-- 올린 사진은 본인 폴더 안의 파일만 연결할 수 있어요
alter table public.jobs drop constraint if exists jobs_photo_path_own;
alter table public.jobs add constraint jobs_photo_path_own check (photo_path is null or photo_path ~ '^[0-9a-f-]{36}/[^/]+$');

create or replace function public.jobs_photo_owner() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.photo_path is not null and split_part(new.photo_path, '/', 1) <> auth.uid()::text then
    new.photo_path := null;
  end if;
  return new;
end $$;
drop trigger if exists jobs_photo_owner on public.jobs;
create trigger jobs_photo_owner before insert on public.jobs
  for each row execute function public.jobs_photo_owner();

-- 사진 저장소 (비공개, 5MB까지)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('property-photos', 'property-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- 올리기: 로그인한 사용자가 자기 폴더에만
drop policy if exists "owner uploads property photos" on storage.objects;
create policy "owner uploads property photos" on storage.objects for insert to authenticated with check (
  bucket_id = 'property-photos' and (storage.foldername(name))[1] = auth.uid()::text
);

-- 보기: 올린 사람, 또는 그 사진이 붙은 의뢰를 볼 수 있는 사람 (의뢰 목록 권한은 jobs의 RLS가 판단)
drop policy if exists "job viewers see property photos" on storage.objects;
create policy "job viewers see property photos" on storage.objects for select to authenticated using (
  bucket_id = 'property-photos'
  and ((storage.foldername(name))[1] = auth.uid()::text
       or exists (select 1 from public.jobs j where j.photo_path = objects.name))
);
