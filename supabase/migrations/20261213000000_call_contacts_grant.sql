-- Premium 영상통화 연락처를 앱이 읽을 수 있게 권한 부여 (2026-12-11)
-- 새 Supabase 프로젝트는 새 표에 읽기 권한을 자동으로 주지 않아서, 저장은 됐는데 Mate·의뢰인 화면에 안 보였어요.
-- 누가 어떤 줄을 볼 수 있는지는 여전히 RLS 정책(의뢰인 본인, 점검 전·중인 담당 Mate)이 정합니다.
-- 여러 번 실행해도 괜찮습니다.
grant select on public.call_contacts to authenticated;
