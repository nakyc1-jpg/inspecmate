# 문제 제기 2단계: 보완 요청 + 25%/50% 부분 환불 (적용 방법)

## 무엇이 바뀌나요
관리자 화면(내 정보 → 관리자 → 문제 제기)의 카드에 버튼이 이렇게 바뀌어요.

| 버튼 | 하는 일 |
| --- | --- |
| **Mate에게 보완 요청 (48시간)** | 메모 칸에 적은 글이 Mate에게 요청으로 가요(비우면 기본 문장). Mate 화면에 "리포트를 보완해 주세요" 칸이 생기고, Mate가 메모와 사진을 보내면 상태가 **보완 도착 · 재검토**로 바뀌어요. 의뢰인도 보완 내용을 볼 수 있어요. |
| **Mate에게 지급 (확정)** | 보완이 잘 됐거나 문제가 없을 때. Mate에게 80% 지급 |
| **25% 환불 (일부 항목 누락)** | 결제 금액의 25%를 의뢰인 카드로 환불, Mate는 남은 금액의 80% |
| **50% 환불 (중요 항목 다수 누락)** | 결제 금액의 50%를 환불, Mate는 남은 금액의 80% |
| **전액 환불 (노쇼·쓸 수 없는 리포트)** | 심각한 경우만. 전액 환불, 의뢰 취소 |

모든 버튼은 실수 방지로 **두 번** 눌러야 실행돼요.

**예시 (Standard A$69)**
- 25% 환불: 의뢰인에게 A$17.25 환불, Mate는 A$41.40 (원래 A$55.20의 75%)
- 50% 환불: 의뢰인에게 A$34.50 환불, Mate는 A$27.60

**묶음권 쿠폰으로 예약한 건**
- 부분 환불: 쿠폰 1장 값의 25%/50%를 묶음권을 산 카드로 환불하고, 쿠폰은 사용 처리돼요.
- 전액 환불: 쿠폰을 돌려줘요 (예전과 같음).

**약관·환불 정책**에도 이 기준(① 보완 먼저 ② 25%/50% ③ 전액은 심각한 경우만)을 넣었어요.

## 적용 순서

### 1단계: SQL 실행 (1분)
1. Supabase 대시보드 → **SQL Editor** → **New query**
2. `supabase_disputes_v2.sql` 내용을 전부 붙여넣고 **Run**
3. 맨 아래에 `disputes v2 ready` 가 보이면 성공

### 2단계: PR 머지
GitHub에서 PR을 머지하면 웹 앱은 자동으로 다시 올라가요. (**꼭 1단계 다음에** 하세요)

### 3단계: 새 zip + 서버 함수 올리기 (3분)
1. `inspecmate-app-live-dispute2.zip` 을 **새 폴더**에 풀기
2. 그 안의 `inspecmate` 폴더에서 PowerShell을 열고:
   ```bash
   npm install
   npx supabase functions deploy --use-api
   ```
   ("not logged in"이 나오면 `npx supabase login` → `npx supabase link --project-ref hpkapekeeihjtiigihlo` 먼저)

## 시험해 보기
1. 지금 검토 대기 중인 21A Phillips St 건에서 메모에 "수압 사진을 추가해 주세요" 적고 **Mate에게 보완 요청** 두 번 누르기
2. Mate 계정(Caleb Ko)으로 그 의뢰를 열면 맨 아래 "리포트를 보완해 주세요" → 메모와 사진 추가 → **보완 보내기**
3. 관리자 화면 **새로고침** → 상태 "보완 도착 · 재검토", Mate 보완 내용과 사진이 보여요
4. **25% 환불** 두 번 → Stripe(inspectmate sandbox) Payments에서 A$17.25 부분 환불, Transfers에 Mate 송금 A$41.40이 보이면 성공

## 문제가 생기면
| 증상 | 확인할 것 |
| --- | --- |
| 보완 요청에 `function admin_request_fix ... does not exist` | 1단계 SQL을 다시 Run |
| 25%/50% 버튼에 `pct must be 25 or 50` 또는 `Unknown action` | 3단계 functions deploy를 안 했어요 |
| Mate가 사진 보낼 때 `row-level security` 오류 | 1단계 SQL을 다시 Run (사진 권한이 들어 있어요) |
