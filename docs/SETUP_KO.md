# 실서비스 연결 가이드 (Supabase 로그인·DB + Stripe 결제)

이 가이드대로 하면 Inspecmate 앱이 데모 데이터 대신 **진짜 계정, 진짜 데이터베이스, Stripe 테스트 결제**로 동작합니다.
처음부터 끝까지 1시간 정도 걸립니다. 모든 결제는 **테스트 모드**라 실제 돈은 나가지 않습니다.

> `.env`에 Supabase 값이 비어 있으면 앱은 지금처럼 데모 모드로 동작합니다. 중간에 멈춰도 앱은 깨지지 않아요.

## 전체 그림

```
의뢰인 앱 ──(로그인·의뢰·리포트)──▶ Supabase (DB, 로그인, 사진 저장)
    │                                     ▲
    └─(Mate 선택 → 결제)──▶ Stripe 결제창 ─┤ 웹훅: "결제 완료" → Mate 배정
                                          │
리포트 확인 → "결제 확정" ──▶ 서버 함수 ──▶ Stripe Connect: Mate 계좌로 80% 송금 (20%는 수수료로 남음)
```

준비물: 이메일 주소, 컴퓨터(터미널), 이 저장소를 받아 둔 폴더.

---

## 1단계. Supabase 프로젝트 만들기 (10분)

1. https://supabase.com 에 가입하고 **New project**를 누릅니다.
2. 입력값
   - Name: `inspecmate`
   - Database Password: **Generate**로 만들고 따로 적어두기
   - Region: **Sydney (ap-southeast-2)** (호주 사용자에게 가장 빠름)
3. 프로젝트가 만들어질 때까지 1~2분 기다립니다.

## 2단계. 데이터베이스 만들기 (3분)

1. 왼쪽 메뉴 **SQL Editor** → **New query**
2. 저장소의 `supabase/migrations/20261203000000_init.sql` 파일 내용을 **전부 복사해서 붙여넣고 Run**
3. "Success. No rows returned"가 나오면, **New query**를 하나 더 열어 `supabase/migrations/20261203010000_grants.sql`도 같은 방법으로 Run 합니다. (앱이 표에 접근할 수 있게 하는 권한. 이게 없으면 앱에서 "permission denied" 오류가 나요)
4. 둘 다 Success가 나오면 끝입니다. 왼쪽 **Table Editor**에 `jobs`, `profiles`, `payments` 등이 보이면 성공.

이 SQL이 만드는 것: 테이블(프로필, 의뢰, 지원, 리포트, 리뷰, 결제), 권한 규칙(본인 데이터만 보기·수정), 가격표(A$49/69/89), 리포트 사진 저장소.

## 3단계. 로그인 방식 확인 (2분)

앱은 **이메일 + 비밀번호**로 가입·로그인합니다. 테스트하는 동안은 가입 확인 메일을 끄는 게 편해요.
(Supabase 기본 메일은 시간당 몇 통만 보낼 수 있고, 메일 내용을 바꾸려면 별도 메일 서비스(SMTP)가 필요해서입니다)

1. 왼쪽 **Authentication → Sign In / Providers**
2. **Email** 항목이 켜져 있는지 확인 (기본으로 켜져 있음)
3. **Confirm email**을 **끄고** 저장
   - 끄면 가입하자마자 바로 로그인돼요. 테스트용 가짜 이메일(예: `mate1@test.com`)도 쓸 수 있어요.

> 출시 전에는 다시 켜야 합니다: **Authentication → Emails → Set up SMTP**에서 Resend 같은 메일 서비스를 연결하고(도메인 필요), **Confirm email**을 켜세요. 이때 메일 문구도 수정할 수 있어요.

## 4단계. 앱에 Supabase 키 넣기 (2분)

1. Supabase 상단의 **Connect** 버튼(또는 **Project Settings → API Keys**)에서 두 값을 복사합니다.
   - Project URL (예: `https://abcdefgh.supabase.co`)
   - **Publishable key** (`sb_publishable_...`로 시작)
2. 저장소 폴더에서 `.env.example`을 복사해 `.env` 파일을 만들고 채웁니다.
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://abcdefgh.supabase.co
   EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxx
   ```
3. `npx expo start`로 앱을 다시 실행하면 로그인 화면이 나옵니다. **계정 만들기**로 가입해 보세요.

여기까지 하면 로그인·의뢰 등록·지원이 실제 DB로 동작합니다. 결제는 아래 Stripe 단계가 끝나야 됩니다.

> ⚠️ `service_role` 키나 `secret` 키는 절대 `.env`(앱)에 넣지 마세요. 앱에 들어간 값은 누구나 꺼내볼 수 있습니다.

## 5단계. Stripe 계정과 Connect 켜기 (15분)

1. https://dashboard.stripe.com/register 에서 가입합니다. 국가는 **Australia**.
2. 대시보드에서 **테스트 모드(Sandbox / Test mode)** 가 켜져 있는지 확인합니다. 이 가이드의 모든 작업은 테스트 모드에서 합니다.
3. **Connect** 켜기
   - 왼쪽 메뉴(또는 검색창)에서 **Connect → Get started**
   - "플랫폼/마켓플레이스" 유형을 고르고, 연결 계정 유형은 **Express**
   - 질문에 답하면 Connect가 켜집니다. (Mate들이 Stripe 화면에서 신분 확인·계좌 등록을 하게 됩니다)
4. **Developers → API keys**에서 **Secret key** (`sk_test_...`)를 복사해 둡니다. 이 키는 다음 단계에서 Supabase에만 넣습니다.

## 6단계. 서버 함수 올리기 (10분, 터미널 사용)

결제창 만들기, Mate 정산, 결제 확인 같은 "돈 관련" 일은 앱이 아닌 서버 함수(`supabase/functions/`)가 합니다.

저장소 폴더에서 터미널을 열고 차례대로 입력하세요.

```bash
# 1) Supabase 로그인 (브라우저가 열리면 승인)
npx supabase login

# 2) 내 프로젝트와 연결. <project-ref>는 Project URL의 abcdefgh 부분
npx supabase link --project-ref <project-ref>

# 3) 서버 함수 6개 한 번에 올리기
npx supabase functions deploy

# 4) Stripe 비밀키 등록
npx supabase secrets set STRIPE_SECRET_KEY=sk_test_xxxxxxxx
```

함수가 잘 올라갔는지는 Supabase **Edge Functions** 메뉴에서 `create-checkout`, `release-payment`, `mate-onboarding`, `stripe-webhook`, `check-in`, `auto-confirm` 6개가 보이면 확인됩니다.

## 7단계. Stripe 웹훅 연결 (5분)

Stripe가 "결제 완료"를 서버에 알려줘야 Mate가 배정됩니다.

1. Stripe **Developers → Webhooks → Add destination (Add endpoint)**
2. 이벤트 범위: **Your account**
3. 이벤트 선택: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.expired`
4. 주소(Endpoint URL):
   ```
   https://<project-ref>.supabase.co/functions/v1/stripe-webhook
   ```
5. 만든 뒤 **Signing secret** (`whsec_...`)을 복사해서 등록
   ```bash
   npx supabase secrets set STRIPE_WEBHOOK_SECRET=whsec_xxxxxxxx
   ```
6. (선택, 권장) 같은 주소로 웹훅을 하나 더 만들되 이벤트 범위를 **Connected accounts**로, 이벤트는 `account.updated`만 선택합니다. 그 Signing secret을 `STRIPE_CONNECT_WEBHOOK_SECRET`으로 등록하면, Mate가 정산 설정을 마치는 즉시 보관 중이던 수익이 자동 지급됩니다. (안 해도 Mate가 앱으로 돌아올 때 확인합니다)

## 8단계. 처음부터 끝까지 테스트 (15분)

계정 2개가 필요합니다 (하나는 의뢰인, 하나는 Mate). 3단계에서 Confirm email을 껐다면 `client@test.com`, `mate@test.com` 같은 가짜 이메일로 만들어도 돼요. 휴대폰 2대 또는 휴대폰 + 웹(`npx expo start --web`)으로 하면 편합니다.

1. **Mate 계정**으로 로그인 → 상단 **Mate** 탭 → **정산 설정하기**
   - Stripe 화면이 열립니다. 테스트 모드에서는 전화번호 인증에 `000 000`, 은행은 테스트용 값(BSB `110000`, 계좌 `000123456`)을 쓰면 됩니다. 화면 안내에 "test" 값 버튼이 있으면 그걸 누르세요.
2. **의뢰인 계정**으로 로그인 → 의뢰 등록
3. Mate 계정 → **일감 찾기**에서 그 의뢰 → **지원**
4. 의뢰인 계정 → 내 의뢰 → 지원한 Mate **선택** → **결제하기**
   - Stripe 결제창에서 테스트 카드 `4242 4242 4242 4242`, 만료일은 미래 아무 날짜, CVC 아무 3자리
   - 결제가 끝나면 앱으로 돌아오고 몇 초 안에 상태가 **Mate booked**로 바뀝니다
5. Mate 계정 → 내 일정 → **체크인** → 리포트 작성(사진 첨부 가능) → 제출
6. 의뢰인 계정 → **리포트 확인 및 결제 확정**
7. Stripe 대시보드 **Connect → (Mate 계정) → 활동**에서 A$69 결제 중 A$55.20 송금이 보이면 성공입니다. 남은 A$13.80이 플랫폼 수수료(20%)예요.

## 9단계. 48시간 자동 확정 켜기 (5분)

의뢰인이 리포트를 받고 48시간 동안 확인도, 문제 신고도 하지 않으면 자동으로 확정되고 Mate에게 지급됩니다. 1시간마다 서버가 확인합니다.

1. 6단계의 `npx supabase functions deploy`로 `auto-confirm` 함수까지 올라가 있어야 합니다.
2. Supabase **SQL Editor** → **New query** → `supabase/migrations/20261206000000_auto_confirm.sql` 내용을 붙여넣기
3. `← 내 Project URL로 바꾸기` 표시가 있는 줄의 `https://YOUR-PROJECT-REF.supabase.co`를 내 **Project URL**로 바꾸고 **Run**
   - 비밀값은 SQL이 알아서 만들어 저장하므로 따로 넣을 것이 없습니다.
4. 확인: 왼쪽 메뉴 **Integrations → Cron**에 `auto-confirm-reports`가 보이면 성공

**48시간 기다리지 않고 테스트하기**: 리포트 제출까지 한 의뢰(의뢰인이 확정하기 전)를 하나 만든 뒤, SQL Editor에서 아래를 실행하면 그 리포트를 49시간 전에 낸 것으로 바꾸고 바로 자동 확정을 돌립니다.

```sql
update public.reports set submitted_at = now() - interval '49 hours'
where job_id = (select id from public.jobs where status = 'reported' order by created_at desc limit 1);

select net.http_post(
  url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/auto-confirm',
  headers := jsonb_build_object('Content-Type', 'application/json',
    'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'auto_confirm_secret')),
  body := '{}'::jsonb);
```

몇 초 뒤 앱에서 그 의뢰가 **완료**로 바뀌고, Stripe에 Mate 송금이 생기면 성공입니다. 결과는 Supabase **Edge Functions → auto-confirm → Logs**에서 `auto-confirm {"confirmed":[...]}`로도 볼 수 있어요.

## 운영 메모

- **문제 신고(dispute)**: 결제는 보관 상태로 남습니다. 지금은 Stripe 대시보드 **Payments**에서 해당 결제를 직접 환불하거나, 문제가 없으면 의뢰인에게 확정을 요청하세요. (관리자 화면은 다음 단계)
- **결제 후 의뢰가 이미 다른 사람에게 배정된 경우**(동시 결제 등): 서버가 자동 환불합니다.
- **48시간 자동 확정**: 리포트 제출 시각 기준입니다. 문제 신고한 건은 자동 확정하지 않습니다. 확정 후 Stripe 송금이 일시적으로 실패한 건은 다음 정각 실행에서 다시 시도합니다.
- **Mate 정산 설정 전 확정된 건**: 지급 대기(`release_pending`)로 두었다가, Mate가 설정을 마치면 자동 지급합니다.
- **실제 결제로 전환**: Stripe에서 사업자 정보(ABN 등)를 완성하고 라이브 모드의 `sk_live_...`와 라이브 웹훅 시크릿으로 6·7단계를 다시 하면 됩니다. 라이브 전환 전에 이용약관·환불 정책 페이지가 필요합니다.

- **GPS 체크인**: Mate가 체크인하면 서버 함수 `check-in`이 휴대폰 위치와 매물 주소 사이 거리를 잽니다. 매물 좌표는 처음 체크인할 때 OpenStreetMap(무료, 키 필요 없음)으로 주소를 찾아 저장합니다. 번지까지 찾으면 100m, 도로까지만 찾으면 300m 안에서만 체크인돼요(GPS 오차는 50m까지 봐줌). 주소를 지도에서 아예 못 찾으면 체크인은 되고 위치만 기록합니다(`jobs.geo_precision = 'none'`, `checkin_lat/lng`). 안드로이드의 가짜 위치 앱은 막습니다. 체크인 위치는 Table Editor의 `jobs` 표에서 볼 수 있어요.

## 채팅·푸시 알림

`docs/CHAT_PUSH_KO.md`를 보세요. (SQL 한 번 실행하면 채팅은 바로 동작, 휴대폰 푸시는 앱 빌드 후)

## 아직 남은 것 (다음 작업 후보)

- Mate 신분 배지(ID/경찰 확인/ABN)는 지금은 운영자가 DB `profiles.badges`에 직접 넣어야 함
- 앱 스토어 빌드에서는 결제 후 복귀 주소를 유니버설 링크(https)로 바꾸는 것을 권장

## 문제가 생기면

| 증상 | 확인할 것 |
| --- | --- |
| 가입 후 "확인 메일을 열어라"고 나옴 | 3단계 **Confirm email**을 껐는지. 이미 만든 계정은 Authentication → Users에서 지우고 다시 가입 |
| "permission denied for table ..." | 2단계의 두 번째 SQL(`..._grants.sql`)을 Run 했는지 |
| "Invalid login credentials" | 이메일·비밀번호 확인. 가입을 먼저 했는지 |
| 결제 후에도 "Mate booked"로 안 바뀜 | 7단계 웹훅 주소와 `STRIPE_WEBHOOK_SECRET`. Stripe 웹훅 화면에서 실패 기록 확인 |
| "Missing secret: STRIPE_SECRET_KEY" 오류 | 6단계 4) `secrets set` 다시 실행 |
| 48시간이 지나도 자동 확정이 안 됨 | 9단계 SQL의 Project URL이 맞는지, `auto-confirm` 함수가 배포됐는지. Edge Functions → auto-confirm → Logs에 401이면 9단계 SQL을 다시 Run |
| Mate 화면에 일감이 안 보임 | 그 계정에서 "정산 설정하기"를 한 번 눌렀는지 (눌러야 Mate로 등록됨) |
