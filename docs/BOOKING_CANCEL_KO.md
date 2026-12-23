# 예약 후 취소·노쇼 환불 (2026-12-23)

## 무엇이 바뀌나요
의뢰인이 Mate를 고르고 결제한 뒤(체크인 전)에도 앱에서 바로 취소하고 환불받을 수 있어요. 환불은 Stripe로 자동 처리돼요.

| 누가 | 언제 | 결과 |
|---|---|---|
| 의뢰인 | 인스펙션 24시간 전보다 일찍 | 전액 환불 (묶음권은 쿠폰 복구) |
| 의뢰인 | 24시간 안 | 75% 환불, 25%는 Mate 보상(수수료 없음) |
| 의뢰인 "Mate가 오지 않았어요" | 시작 1시간 뒤에도 체크인 없음 | 전액 환불, 노쇼 기록 |
| Mate "이 일감 취소하기" | 체크인 전 | 의뢰인 전액 환불 |

- 양쪽에 앱 알림 + 이메일이 가요.
- 누가 왜 취소했는지는 jobs.cancel_reason 에 남아요 (client / client_late / mate / no_show).
- 약관(환불 정책)의 "취소 방법"도 이메일 대신 앱 버튼으로 바뀌었어요.

## 적용 순서 (1번만)
1. PR 68 먼저 머지하고 `supabase_client_reminder.sql` 실행
2. 이 PR 머지
3. Supabase SQL Editor에서 `supabase_booking_cancel.sql` 실행
4. 새 zip 폴더에서 `npx supabase functions deploy cancel-booking --use-api`

## 시험 (Stripe 테스트 모드)
1. 내일 날짜로 의뢰 → Mate 지원 → 결제
2. 의뢰인 화면 맨 아래 "예약 취소하기" → 안내 문구 확인 → "취소할게요"
3. Stripe 대시보드 > Payments 에서 75%(24시간 안) 또는 전액 환불 확인
