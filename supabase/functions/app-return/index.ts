// Stripe 결제·정산 화면이 끝나면 돌아오는 https 중계 주소.
// Stripe는 https 주소만 받아서, 휴대폰 앱 주소(inspecmate://...)는 여기서 302로 넘겨줘요.
// 로그인 없이 열리므로(verify_jwt=false) 허용한 앱 주소로만 보냅니다.
// GET /functions/v1/app-return?to=inspecmate%3A%2F%2Fjob%2F123
const SCHEMES = ['inspecmate:', 'exp:', 'exps:'];

Deno.serve(req => {
  const to = new URL(req.url).searchParams.get('to') ?? '';
  let ok = false;
  try { ok = SCHEMES.includes(new URL(to).protocol); } catch { ok = false; }
  if (!ok) return new Response('Invalid return address', { status: 400 });
  return new Response(null, { status: 302, headers: { Location: to, 'Cache-Control': 'no-store' } });
});
