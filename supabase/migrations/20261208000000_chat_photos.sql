-- 채팅 사진 보내기
-- Supabase 대시보드 > SQL Editor에 붙여넣고 Run 하세요. (채팅·직거래 방지 SQL을 먼저 실행한 프로젝트 기준)
-- 여러 번 실행해도 괜찮습니다.
--
-- * 사진은 비공개 저장소 'chat-photos'에 <의뢰 id>/<파일명> 으로 저장되고, 그 의뢰의 의뢰인과 Mate만 볼 수 있어요.
-- * 사진 한 장 최대 5MB, 이미지 파일만.
-- * 메시지는 글 없이 사진만 보내도 됩니다.

alter table public.messages add column if not exists image_path text;

-- 글 또는 사진 중 하나는 있어야 함
alter table public.messages drop constraint if exists messages_body_check;
alter table public.messages drop constraint if exists messages_body_or_image;
alter table public.messages add constraint messages_body_or_image check (
  char_length(body) <= 2000 and (char_length(btrim(body)) >= 1 or image_path is not null)
);
alter table public.messages alter column body set default '';

-- 앱이 넣을 수 있는 열: job_id, body, image_path
grant insert (job_id, body, image_path) on public.messages to authenticated;

-- 사진 경로는 반드시 그 의뢰 폴더 안이어야 함 (다른 의뢰 사진을 끌어다 쓰지 못하게)
create or replace function public.messages_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_masked text;
begin
  new.body := coalesce(new.body, '');
  if new.image_path is not null and split_part(new.image_path, '/', 1) <> new.job_id::text then
    raise exception 'invalid image path';
  end if;
  v_masked := public.mask_contacts(new.body);
  new.flagged := v_masked <> new.body
    or new.body ~* '(whats\s*app|kakao|카톡|카카오|telegram|텔레그램|wechat|위챗|instagram|insta\M|인스타|messenger|facebook|페이스북|line\s*id|signal\s*app|my (number|mobile|phone|email)|call me|text me|문자\s*(줘|주세요|해)|전화\s*(줘|주세요|해)|번호\s*(알려|주세요|줘)|현금|cash|bank transfer|bsb|계좌)';
  new.body := v_masked;
  return new;
end $$;

-- 사진 메시지 알림: 글이 없으면 "📷 사진" / "📷 Photo"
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
    v_text := case when v_lang = 'ko' then '📷 사진' else '📷 Photo' end;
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

-- ---------------------------------------------------------------------------
-- 사진 저장소 (비공개)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat-photos', 'chat-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- 올리기: 그 의뢰의 의뢰인·Mate, 결제 완료, 채팅이 열려 있을 때 (완료 7일 이내)
drop policy if exists "chat members upload chat photos" on storage.objects;
create policy "chat members upload chat photos" on storage.objects for insert to authenticated with check (
  bucket_id = 'chat-photos'
  and exists (
    select 1 from public.jobs j
    where j.id::text = (storage.foldername(name))[1]
      and j.paid and j.mate_id is not null and j.status <> 'cancelled'
      and (j.requester_id = auth.uid() or j.mate_id = auth.uid())
      and (j.status <> 'completed' or coalesce(j.completed_at, now()) > now() - interval '7 days')
  )
);

-- 보기: 그 의뢰의 의뢰인·Mate
drop policy if exists "chat members view chat photos" on storage.objects;
create policy "chat members view chat photos" on storage.objects for select to authenticated using (
  bucket_id = 'chat-photos'
  and exists (
    select 1 from public.jobs j
    where j.id::text = (storage.foldername(name))[1]
      and j.mate_id is not null and (j.requester_id = auth.uid() or j.mate_id = auth.uid())
  )
);
