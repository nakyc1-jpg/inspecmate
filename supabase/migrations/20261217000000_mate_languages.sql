-- Mate가 할 수 있는 언어 + 의뢰인이 원하는 Mate 언어 (2026-12-13)
-- Supabase 대시보드 > SQL Editor에 붙여넣고 Run 하세요. 여러 번 실행해도 괜찮습니다.
--
-- 언어 코드: en(English) ko(한국어) ja(日本語) zh(中文) es(Español)
-- 1) profiles.mate_langs: Mate가 고른 언어를 'en,ko' 처럼 쉼표로 저장 (이미 있는 칸, 앱에서 수정 가능)
--    아무도 안 고른 기본값 'English'는 비워서, Mate에게 "언어를 등록해 주세요" 안내가 뜨게 합니다.
-- 2) jobs.pref_lang: 의뢰인이 원하는 Mate 언어 (없으면 상관없음)

-- ---------------------------------------------------------------------------
-- 1) Mate 언어
-- ---------------------------------------------------------------------------
alter table public.profiles alter column mate_langs set default '';

-- 예전 글자 값(예: 'English', 'Korean · English')을 코드로 바꿉니다. 기본값 'English' 그대로인 사람은 비웁니다.
update public.profiles set mate_langs = '' where mate_langs = 'English';
update public.profiles p set mate_langs = coalesce((
  select string_agg(code, ',' order by ord)
  from (
    select distinct l.code, l.ord
    from (values ('en', 1, 'english'), ('ko', 2, 'korean'), ('ja', 3, 'japanese'), ('zh', 4, 'chinese'),
                 ('zh', 4, 'mandarin'), ('zh', 4, 'cantonese'), ('es', 5, 'spanish')) as l(code, ord, name)
    where lower(p.mate_langs) ~ ('(^|[^a-z])(' || l.code || '|' || l.name || ')([^a-z]|$)')
  ) x
), '')
where mate_langs !~ '^((en|ko|ja|zh|es)(,(en|ko|ja|zh|es))*)?$';

do $$ begin
  alter table public.profiles add constraint profiles_mate_langs_chk
    check (mate_langs ~ '^((en|ko|ja|zh|es)(,(en|ko|ja|zh|es))*)?$');
exception when duplicate_object then null; end $$;

-- 앱(로그인한 사용자)이 자기 mate_langs를 고칠 수 있는 권한 (처음부터 있지만 한 번 더)
grant update (mate_langs) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- 2) 의뢰인이 원하는 Mate 언어
-- ---------------------------------------------------------------------------
alter table public.jobs add column if not exists pref_lang text;
do $$ begin
  alter table public.jobs add constraint jobs_pref_lang_chk check (pref_lang is null or pref_lang in ('en', 'ko', 'ja', 'zh', 'es'));
exception when duplicate_object then null; end $$;
