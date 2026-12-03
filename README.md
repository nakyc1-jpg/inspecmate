# Inspecmate

호주 임대 인스펙션에 직접 가기 어려운 **의뢰인**과, 대신 다녀와 체크리스트·사진 리포트와 신청 링크를 전해주는 **Mate(대행인)** 를 연결하는 앱입니다.

이 저장소는 MVP 앱(Expo + React Native + TypeScript)입니다. 지금은 서버 없이 앱 안의 예시 데이터로 전체 흐름이 동작합니다.

## 실행

```bash
npm install
npx expo start        # 휴대폰의 Expo Go로 QR 코드 스캔
npx expo start --web  # 브라우저에서 보기
```

## 들어있는 흐름

상단의 **의뢰인 / Mate** 버튼으로 모드를 바꾸면, 한 기기에서 양쪽 흐름을 모두 테스트할 수 있습니다.

1. 의뢰인: 의뢰 등록 → 서비스 등급 선택 → 결제(데모, 플랫폼이 금액 보관)
2. Mate: 근처 일감 목록 → 지원
3. 의뢰인: 지원한 Mate의 평점·인증 배지를 보고 배정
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
  lib/store.tsx           앱 상태 (현재 메모리, 이후 Supabase로 교체)
```

## 사업 기준값

`src/lib/domain.ts`에 모아뒀습니다.

확정 (2026-12-03)
- 가격: 기본 A$49 / 표준 A$69 / 프리미엄 A$89 (GST 포함)
- 플랫폼 수수료: 20% (`FEE`), Mate 수령액은 의뢰 금액의 80%
- 출시 도시: Brisbane (`LAUNCH_CITY`)

아직 확정 전
- 대상: 임대 인스펙션만 (매매 인스펙션 포함 여부 미정)
- 24시간 이내 취소 시 차감 기준

## 시뮬레이션인 부분과 다음 단계

| 지금 (데모) | 실서비스 |
| --- | --- |
| 메모리 상태, 예시 데이터 | Supabase: Auth, `jobs`/`reports`/`reviews` 테이블, Realtime |
| 결제 버튼만 있음 | Stripe Connect: 결제 보관 후 리포트 확인 시 Mate에게 지급 |
| 체크인 버튼 | expo-location으로 위치 확인, 서버에서 매물 반경 검증 |
| 사진은 기기에만 | Supabase Storage 업로드, 촬영 시각 검증 |
| 다른 Mate 지원은 타이머로 흉내 | 푸시 알림(expo-notifications), 채팅 |
| 신원 배지는 고정값 | Stripe Identity 등으로 신분증·셀카 인증 |

코드 안의 `TODO:` 주석이 각 교체 지점입니다.
