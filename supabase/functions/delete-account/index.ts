// 계정 삭제 (앱 안에서 바로). App Store·Google Play 규정상 앱 안에서 삭제를 시작할 수 있어야 합니다.
// 요청: {}  응답: { deleted: true } | 409 { error, code: 'active_jobs' }
//
// 결제·리포트·분쟁 기록은 세금·분쟁 처리 때문에 남겨야 해서, 계정 행을 지우지 않고
// 개인정보만 지운 뒤(이름·소개·연락처·푸시·위치) 로그인할 수 없게 막습니다.
import { admin, handler, HttpError, json, requireUser } from '../_shared/common.ts';

const ACTIVE = ['assigned', 'checked_in', 'reported', 'disputed'];

Deno.serve(handler(async req => {
  if (req.method !== 'POST') throw new HttpError(405, 'POST only');
  const user = await requireUser(req);
  const id = user.id;

  // 진행 중인 의뢰(결제 후 점검 전~확정 전, 분쟁 중)가 있으면 먼저 끝내야 합니다.
  const { count, error: cErr } = await admin.from('jobs').select('id', { count: 'exact', head: true })
    .or(`requester_id.eq.${id},mate_id.eq.${id}`).in('status', ACTIVE);
  if (cErr) throw cErr;
  if ((count ?? 0) > 0) return json({ error: 'You have bookings in progress. Finish or cancel them first.', code: 'active_jobs' }, 409);

  // 아직 Mate를 고르지 않은(결제 전) 내 의뢰는 취소, 열린 의뢰에 낸 지원은 철회
  await admin.from('jobs').update({ status: 'cancelled' }).eq('requester_id', id).eq('status', 'open');
  const { data: openJobs } = await admin.from('jobs').select('id').eq('status', 'open');
  const openIds = (openJobs ?? []).map(j => j.id);
  if (openIds.length) await admin.from('applications').delete().eq('mate_id', id).in('job_id', openIds);

  // 개인정보 지우기
  const { error: pErr } = await admin.from('profiles').update({
    full_name: 'Deleted user', mate_bio: '', is_mate: false, is_admin: false,
  }).eq('id', id);
  if (pErr) throw pErr;
  await admin.from('push_tokens').delete().eq('user_id', id);
  await admin.from('mate_areas').delete().eq('mate_id', id);
  await admin.from('call_contacts').update({ handle: '---' }).eq('requester_id', id);

  // 로그인 막기: 이메일을 지우고(같은 이메일로 다시 가입 가능) 계정을 영구 정지
  const { error: aErr } = await admin.auth.admin.updateUserById(id, {
    email: `deleted-${id}@deleted.invalid`,
    email_confirm: true,
    user_metadata: {},
    ban_duration: '876000h',
  });
  if (aErr) throw aErr;

  return json({ deleted: true });
}));
