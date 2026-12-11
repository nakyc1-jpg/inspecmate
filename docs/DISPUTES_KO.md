# 문제 제기 양식 + 관리자 처리 (적용 방법)

## 무엇이 바뀌나요
1. **의뢰인 문제 제기 양식**: 리포트를 받은 뒤 **문제 제기**를 누르면
   - 1단계: 큰 카테고리 고르기
     - 리포트 내용이 실제와 달라요
     - 사진·영상이 부족하거나 잘 안 보여요
     - 요청한 '꼭 확인' 항목이 빠졌어요
     - Mate가 방문하지 않았거나 늦었어요
     - 영상통화를 하지 않았어요 (Premium 의뢰에만 보여요)
     - 기타
   - 2단계: 어떤 문제인지 적기 (10자 이상, 카테고리마다 예시 문장이 보여요)
   - **검토 요청하기**를 누르면 접수돼요.
2. **접수되면**: 48시간 자동 확정이 멈추고 결제는 계속 보관돼요. Mate에게 "의뢰인이 문제를 제기했어요" 알림이 가고, Mate 화면에도 카테고리와 내용이 보여요. 관리자에게도 알림이 가요.
3. **관리자 화면**: 내 정보 → 관리자 → **문제 제기**. 검토 대기 건이 위에 보여요. 카드마다 카테고리, 의뢰인이 쓴 내용, 의뢰인·Mate 이름과 이메일, 결제 금액, GPS 체크인 시각과 매물까지 거리, 리포트 제출 시각·사진 수·영상 여부, Mate 총평이 보여요.
   - **Mate에게 지급 (확정)**: 문제 없음 → 의뢰 완료, Mate에게 80% 지급 (의뢰인의 "결제 확정"과 같아요)
   - **의뢰인에게 전액 환불**: 카드 결제는 Stripe로 자동 환불, 묶음권 쿠폰으로 예약한 건은 쿠폰을 돌려줘요. 의뢰는 취소로 바뀌어요.
   - 실수 방지를 위해 버튼을 **두 번** 눌러야 실행돼요.
   - 메모 칸에 적은 내용은 의뢰인과 Mate 화면에 "운영팀 메모"로 보여요.
   - 부분 환불(예: 50%)은 아직 버튼이 없어요. Stripe 대시보드에서 직접 하세요.

## 적용 순서

### 1단계: SQL 실행 (1분)
1. Supabase 대시보드 → 왼쪽 **SQL Editor** → **New query**
2. `supabase_disputes.sql` 파일 내용을 전부 붙여넣고 **Run**
3. 맨 아래에 `disputes ready` 가 보이면 성공 (여러 번 실행해도 괜찮아요)

### 2단계: 새 앱 zip 풀기 + 서버 함수 올리기 (3분)
1. `inspecmate-app-live-dispute.zip` 을 **새 폴더**에 풀기
2. 그 폴더 안 `inspecmate` 폴더에서 터미널(PowerShell)을 열고:
   ```bash
   npm install
   npx supabase functions deploy --use-api
   ```
   - "not logged in" / "project not linked" 가 나오면 먼저:
     ```bash
     npx supabase login
     npx supabase link --project-ref hpkapekeeihjtiigihlo
     ```
3. Supabase → **Edge Functions** 목록에 `resolve-dispute` 가 새로 보이면 성공

### 3단계: 웹은 자동
GitHub에서 PR을 머지하면 웹 앱(app.inspectorentals.com.au)은 Netlify가 알아서 다시 올려요. 휴대폰 앱은 위 zip 폴더에서 `npx expo start`.

> 순서 중요: **SQL을 먼저 실행한 뒤 PR을 머지**하세요. 반대로 하면 머지 직후 웹에서 문제 제기가 잠깐 오류가 나요.

## 시험해 보기
1. 의뢰인 계정: 리포트가 도착한 의뢰(상태 "리포트") → **문제 제기** → 카테고리 고르고 내용 적기 → **검토 요청하기**
2. 상태가 **검토 중**으로 바뀌고, 아래에 "접수한 내용"이 보이면 성공
3. Mate 계정: 같은 의뢰를 열면 노란 안내 + 카테고리·내용이 보여요
4. 관리자 계정(PC 웹 추천): `https://app.inspectorentals.com.au/admin-disputes` → 카드에서 **Mate에게 지급** 두 번 누르기
5. Stripe(테스트 모드 "inspectmate sandbox") → Transfers 에 Mate 송금이 생기면 성공. 환불을 시험했다면 Payments 에서 Refunded 로 보여요.

## 문제가 생기면
| 증상 | 확인할 것 |
| --- | --- |
| 문제 제기 누르면 `function dispute_job ... does not exist` | 1단계 SQL을 안 했거나 오류가 났어요. 다시 Run |
| 관리자 화면에 `admin only` | 관리자 계정으로 로그인했는지 (CHAT_GUARD_ADMIN_KO.md 2단계) |
| 지급/환불 버튼에 `Failed to send a request` 또는 404 | 2단계 `functions deploy` 를 안 했어요 |
| `No held payment for this job` | 이미 지급·환불된 건이에요. Stripe에서 확인 |
