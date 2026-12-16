-- 리포트 워크스루 영상 한도 50MB → 300MB (2026-12-16 YC 요청)
-- 먼저 할 일: Supabase를 Pro 요금제로 올리고, 대시보드 Storage → Settings → "Global file size limit" 을 300 MB 이상으로.
--   (무료 요금제는 전체 한도가 50MB로 고정이라, 이 SQL만 실행해도 50MB 넘는 영상은 거절돼요.)
-- 앱의 src/lib/domain.ts VIDEO.MAX_MB(300)와 같아야 해요. 여러 번 실행해도 괜찮아요.
update storage.buckets
   set file_size_limit = 314572800  -- 300MB
 where id = 'report-videos';
