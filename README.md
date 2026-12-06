# Inspecmate

호주 임대 인스펙션에 직접 가기 어려운 **의뢰인**과, 대신 다녀와 체크리스트·사진 리포트와 신청 링크를 전해주는 **Mate(대행인)** 를 연결하는 앱입니다.

이 저장소는 MVP 앱(Expo + React Native + TypeScript)입니다. 두 가지 모드로 동작합니다.

- **데모 모드** (기본): `.env`가 없으면 서버 없이 앱 안의 예시 데이터로 전체 흐름이 동작합니다.
- **실서비스 모드**: `.env`에 Supabase 키를 넣으면 이메일·비밀번호 로그인, Supabase DB, Stripe 결제(Checkout)와 Mate 정산(Stripe Connect)으로 동작합니다. 설정 방법은 **[docs/SETUP_KO.md](docs/SETUP_KO.md)** 를 따라 하세요.

## 실행

```bash
npm install
npx expo start        # 휴대폰의 Expo Go로 QR 코드 스캔
npx expo start --web  # 브라우저에서 보기
```

## 들어있는 흐름

상단의 **Client / Mate** 버튼으로 모드를 바꾸면, 한 기기에서 양쪽 흐름을 모두 테스트할 수 있습니다.
오른쪽 위 **EN / 한국어** 버튼으로 언어를 바꿀 수 있습니다. 기본 언어는 영어입니다.

1. 의뢰인: 의뢰 등록 → 서비스 등급 선택 (이 단계에서는 결제하지 않음)
2. Mate: 근처 일감 목록 → 지원
3. 의뢰인: 지원한 Mate의 평점·인증 배지를 보고 선택 → 바로 결제(데모, 플랫폼이 금액 보관) → 배정
4. Mate: 현장 GPS 체크인(시뮬레이션) → 8개 항목 점수·메모, 사진(기기 사진 보관함), 신청 링크, 총평 → 리포트 제출
5. 의뢰인: 리포트 확인 → 결제 확정 또는 문제 신고 → 리뷰
6. Mate: 수익(출금 가능 / 보관 중) 확인

## 구조

```
src/
  app/                    Expo Router 화면 (파일 = 화면)
    _layout.tsx           루트 Stack + 상태 Provider
    (requester)/          의뢰인 탭: 내 의뢰(index), 의뢰하기(new), 안심 보장(trust)
    (mate)/               Mate 탭: 일감 찾기(jobs), 내 일정(schedule), 수익(earnings)
    job/[id].tsx          의뢰인용 의뢰 상세 (배정, 리포트 확인, 결제 확정, 리뷰)
    task/[id].tsx         Mate용 일감 상세 (지원, 체크인, 리포트 작성)
  components/             공통 UI (screen, ui, form)
  constants/theme.ts      브랜드 컬러 (Primary #1F5EFF, Navy #0B1F44)
  lib/domain.ts           타입, 가격·수수료, 체크리스트, 상태, 예시 데이터
  lib/i18n.ts             화면 문구 (영어 기본, 한국어). 새 문구는 en에 추가하면 ko 누락을 타입 검사가 알려줌
  lib/store.tsx           앱 상태와 동작 (데모: 메모리 / 실서비스: Supabase·Stripe)
  lib/live.ts             Supabase 읽기·쓰기, 서버 함수 호출
  lib/supabase.ts         Supabase 클라이언트 (.env 없으면 null → 데모 모드)
supabase/
  migrations/             DB 스키마, 권한 규칙, 상태 전환 함수 (SQL)
  functions/              서버 함수 (Deno): create-checkout, release-payment, mate-onboarding, stripe-webhook
docs/SETUP_KO.md          Supabase·Stripe 계정 만들기와 키 넣기 (한국어 단계별 안내)
```

## 사업 기준값

`src/lib/domain.ts`에 모아뒀습니다.

확정 (2026-12-03)
- 가격: 기본 A$49 / 표준 A$69 / 프리미엄 A$89 (GST 포함)
- 플랫폼 수수료: 20% (`FEE`), Mate 수령액은 의뢰 금액의 80%
- 출시 도시: Brisbane, 시티 주변부터 (`LAUNCH_CITY`)
- 대상: 우선 임대 인스펙션만

아직 확정 전
- 24시간 이내 취소 시 차감 기준

## 시뮬레이션인 부분과 다음 단계

| 지금 (데모) | 실서비스 |
| --- | --- |
| ~~메모리 상태, 예시 데이터~~ | ✅ Supabase: 이메일·비밀번호 로그인, 테이블·권한(RLS), Realtime, 사진 Storage |
| ~~Mate 선택 시 결제 버튼만 있음~~ | ✅ Stripe Checkout 결제·보관, 리포트 확인 시 Stripe Connect로 Mate에게 80% 지급 |
| ~~리포트 확인 48시간 후 자동 확정 (문구만)~~ | ✅ Supabase 예약 작업(pg_cron)이 1시간마다 auto-confirm 함수 호출 |
| 언어 기본값은 영어 고정 | 기기 언어로 초기값, 선택 언어 저장 (expo-localization) |
| 체크인 버튼 | expo-location으로 위치 확인, 서버에서 매물 반경 검증 |
| 사진은 기기에만 | Supabase Storage 업로드, 촬영 시각 검증 |
| 다른 Mate 지원은 타이머로 흉내 | 푸시 알림(expo-notifications), 채팅 |
| 신원 배지는 고정값 | Stripe Identity 등으로 신분증·셀카 인증 |

코드 안의 `TODO:` 주석이 각 교체 지점입니다.
