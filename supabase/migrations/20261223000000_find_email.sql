-- 이메일(아이디) 찾기: 가입할 때 적은 이름으로 이메일을 일부 가려서 보여 줍니다.
-- 예: yc****@naver.com  (앞 2글자 + **** + @도메인). 인증을 마친 계정만, 최대 5개.
-- 로그인 전 화면에서 부르므로 anon(로그인 안 한 사람)도 실행할 수 있어요.
create or replace function public.find_email_hint(p_name text)
returns setof text
language sql
stable
security definer
set search_path = public, auth
as $$
  select left(split_part(u.email, '@', 1), case when length(split_part(u.email, '@', 1)) <= 3 then 1 else 2 end)
         || '****@' || split_part(u.email, '@', 2)
  from public.profiles p
  join auth.users u on u.id = p.id
  where length(btrim(coalesce(p_name, ''))) >= 2
    and lower(btrim(p.full_name)) = lower(btrim(p_name))
    and u.email_confirmed_at is not null
    and u.email not like 'deleted-%@deleted.invalid'
    and coalesce(u.banned_until, now() - interval '1 second') < now()
  order by u.created_at
  limit 5
$$;

revoke all on function public.find_email_hint(text) from public;
grant execute on function public.find_email_hint(text) to anon, authenticated;
