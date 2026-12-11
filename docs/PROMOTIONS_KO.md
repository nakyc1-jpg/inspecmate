# 3회 묶음권 + 신규 가입 10% 쿠폰 켜기

약 **15분**. 위에서부터 순서대로 하세요.

## 어떻게 동작하나요
- **3회 묶음권**: 같은 서비스 등급 3회를 10% 할인해서 미리 결제해요. 쿠폰 3장이 생기고 **1년** 동안 같은 등급 의뢰에 쓸 수 있어요.
  Mate를 고르면 결제 화면에 **"묶음권 쿠폰 사용하기"**가 기본으로 선택돼 있고, 카드 결제로 바꿀 수도 있어요.

  | 등급 | 정가 3회 | 묶음권 | 쿠폰 1장 값 | Mate가 받는 돈 (1회) | 플랫폼 몫 (1회) |
  | --- | --- | --- | --- | --- | --- |
  | Basic | A$147 | **A$132.30** | A$44.10 | A$39.20 | A$4.90 |
  | Standard | A$207 | **A$186.30** | A$62.10 | A$55.20 | A$6.90 |
  | Premium | A$267 | **A$240.30** | A$80.10 | A$71.20 | A$8.90 |

- **신규 가입 쿠폰**: 결제된 예약이 한 번도 없는 사람은 카드 결제 때 **자동으로 10% 할인**돼요 (1인 1회, 묶음권과 중복 안 됨).
  예: Standard A$69 → A$62.10. Mate는 그대로 A$55.20을 받아요.
- 두 할인 모두 **플랫폼 수수료에서 부담**해서 Mate가 받는 돈은 줄지 않아요.

## 1. 새 코드 받기
이 변경이 들어간 **새 통합 zip**을 받아 **새 폴더**에 풀고, `package.json`이 보이는 폴더에서 PowerShell을 엽니다.
```bash
npm install
```

## 2. SQL 1개 실행 (3분)
Supabase → **SQL Editor** → **New query** → 프로젝트 파일함의 `supabase_promotions.sql` 내용을 전부 붙여넣고 **Run**.
- **Success**가 나오면 성공. 여러 번 실행해도 괜찮아요.
- 확인: **Table Editor**에 `bundles`, `credits` 표가 보이면 됩니다.

## 3. 서버 함수 올리기 (5분)
```bash
npx supabase login
npx supabase link --project-ref hpkapekeeihjtiigihlo
npx supabase functions deploy --use-api
```
- 확인: **Edge Functions**에 `buy-bundle`이 새로 보이면 성공 (모두 7개).
- Stripe 웹훅은 **바꿀 것 없어요**. 묶음권도 기존 `checkout.session.completed` 이벤트를 씁니다.

## 4. 앱 실행해서 테스트 (5분)
```bash
npx expo start
```
1. 의뢰인 계정 홈에 **"환영해요! 첫 예약은 10% 할인돼요"** 초록 안내가 보이는지 확인.
2. 홈의 **"3회 묶음권 10% 할인"** 카드 → **Basic 묶음권 구매** → 테스트 카드 `4242 4242 4242 4242`, 아무 미래 날짜, CVC `123`.
3. 앱으로 돌아오면 **"내 쿠폰: 기본 · 3장 남음"**이 보이면 성공. (Supabase Table Editor → `credits`에 3줄)
4. **Basic** 등급 의뢰를 등록하고, Mate 계정으로 지원 → 의뢰인이 Mate 선택 → **"묶음권 쿠폰 사용하기"** → **쿠폰으로 예약하기**. 결제창 없이 바로 배정돼요.
5. Mate가 체크인·리포트 제출 → 의뢰인이 결제 확정 → Stripe(**inspectmate sandbox**) → **Connect → Transfers**에 **A$39.20** 송금이 보이면 끝.

## 운영자가 알아둘 것
- **쿠폰 예약 취소(쿠폰 돌려주기)**: Mate 미방문·중개인 취소·24시간 전 취소일 때 SQL Editor에서
  ```sql
  select public.admin_restore_credit('<의뢰 id>');
  ```
  의뢰는 취소되고 쿠폰이 다시 사용 가능해져요 (유효기간이 30일 안에 끝나면 30일 연장).
- **안 쓴 쿠폰 환불**: Stripe → 해당 묶음권 결제 → **Refund**에서 남은 장수 × 쿠폰 1장 값만큼 부분 환불하고,
  Table Editor → `credits`에서 그 쿠폰들의 `status`를 `refunded`로 바꾸세요.

## 문제가 생기면
| 증상 | 확인할 것 |
| --- | --- |
| "Could not find the table 'public.bundles'" 오류 | 2단계 SQL(`supabase_promotions.sql`)을 아직 실행하지 않은 것. 실행하면 바로 해결 |
| 묶음권 결제 후 쿠폰이 안 보임 | 2단계 SQL 실행했는지, 3단계 배포 후 `stripe-webhook`이 새 버전인지 |
| "Function not found" (구매 버튼) | 3단계에서 `buy-bundle`이 올라갔는지 |
| "No bundle credit available" | 쿠폰과 의뢰의 **등급이 같은지** (Standard 쿠폰은 Standard 의뢰에만) |
| 신규 할인이 안 붙음 | 그 계정에 이미 결제된 예약이 있으면 정상 (첫 예약만) |
