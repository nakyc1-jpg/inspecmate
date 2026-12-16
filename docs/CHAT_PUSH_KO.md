# 채팅 + 푸시 알림 켜기

이 업데이트로 두 가지가 생깁니다.

- **채팅**: 의뢰인이 Mate를 선택하고 결제하면, 의뢰 화면에 **"OO 님과 채팅"** 버튼이 생깁니다. 의뢰인과 그 Mate만 대화할 수 있고, 메시지는 실시간으로 보입니다. 웹과 휴대폰 모두 됩니다.
- **푸시 알림**: 아래 일이 생기면 휴대폰으로 알림이 갑니다. 알림을 누르면 해당 화면이 열립니다. 알림 언어는 앱에서 고른 언어(EN/한국어)를 따릅니다.

| 언제 | 누구에게 |
| --- | --- |
| 새 의뢰 등록 | 모든 Mate |
| Mate가 지원 | 의뢰인 |
| Mate 선택·결제 완료 | 선택된 Mate (선택 안 된 지원자에게도 안내) |
| Mate 체크인 | 의뢰인 |
| 리포트 제출 | 의뢰인 |
| 결제 확정 | Mate |
| 문제 신고 | Mate |
| 의뢰 취소 | 지원했던 Mate |
| 새 채팅 메시지 | 상대방 |

> 푸시 알림은 **휴대폰에 설치한 앱(개발 빌드 또는 스토어 앱)** 에서만 옵니다. 웹과 Expo Go 앱에서는 알림이 오지 않지만, 앱 화면은 지금처럼 실시간으로 바뀝니다.

---

## 1단계. 데이터베이스 업데이트 (3분) — 채팅·알림 둘 다 필요

1. Supabase 대시보드 → 왼쪽 **SQL Editor** → **New query**
2. 저장소의 `supabase/migrations/20261206030000_chat_push.sql` 파일 내용을 **전부 복사해서 붙여넣고 Run**
3. "Success. No rows returned"가 나오면 끝. 왼쪽 **Table Editor**에 `messages`, `push_tokens`, `notifications`가 보이면 성공입니다.

> 이 SQL은 **한 번만** 실행하세요. 두 번 실행하면 "already exists" 오류가 납니다(이미 적용됐다는 뜻이라 괜찮아요).

서버 함수(Edge Functions)는 다시 배포할 필요가 없습니다. 알림은 데이터베이스가 Expo 알림 서버로 직접 보냅니다.

## 2단계. 새 앱 코드로 실행 (5분)

1. 새 앱 zip을 **새 폴더**에 풀고(예전 폴더에 덮어쓰지 않기), 예전 폴더의 `.env` 파일을 새 폴더로 복사합니다.
2. 새 폴더에서 터미널을 열고:
   ```bash
   npm install
   npx expo start
   ```
3. 채팅 테스트 (계정 2개)
   - 의뢰인 계정: 의뢰 등록 → Mate 계정으로 지원 → 의뢰인이 Mate 선택·결제(테스트 카드 `4242 4242 4242 4242`)
   - 의뢰인 화면의 **"OO 님과 채팅"** 을 눌러 메시지를 보냅니다.
   - Mate 계정의 **내 일정 → 그 일감 → "OO 님과 채팅"** 에서 메시지가 바로 보이면 성공.

여기까지 하면 채팅은 완성입니다. 알림 기록은 Supabase **Table Editor → notifications** 에서 볼 수 있어요 (휴대폰 앱이 아직 없으면 기록만 쌓이고 발송은 안 됩니다).

---

## 3단계. 휴대폰으로 푸시 알림 받기 (선택, 1~2시간) — 안드로이드 기준

푸시 알림은 Expo Go 앱으로는 받을 수 없어서, 우리 앱을 직접 빌드해서 휴대폰에 설치해야 합니다. 앱 스토어 출시 준비 때 어차피 하는 작업이라, **지금 바로 안 해도 됩니다.** 해보고 싶을 때 아래 순서대로 하세요.

### 3-1. Expo 계정과 프로젝트 연결
1. https://expo.dev 에서 무료 가입
2. 앱 폴더 터미널에서:
   ```bash
   npx eas-cli@latest login
   npx eas-cli@latest init
   ```
   질문이 나오면 Enter(Yes). `app.json`에 `"projectId"`가 생기면 성공입니다.

### 3-2. 안드로이드 알림용 Firebase 설정
1. https://console.firebase.google.com → **프로젝트 추가** (이름: inspecmate, Google 애널리틱스는 꺼도 됨)
2. 프로젝트 화면에서 **안드로이드 아이콘** 클릭 → 패키지 이름에 `au.com.inspectorentals.app` 입력 → 앱 등록
3. **google-services.json** 다운로드 → 앱 폴더(package.json 있는 곳)에 넣기
4. `app.json`의 `"android": {` 안에 한 줄 추가:
   ```json
   "googleServicesFile": "./google-services.json",
   ```
5. Firebase **프로젝트 설정(톱니바퀴) → 서비스 계정 → 새 비공개 키 생성** → JSON 파일 다운로드 (⚠️ 이 파일은 비밀번호와 같아요. 채팅이나 GitHub에 올리지 마세요)
6. 터미널에서:
   ```bash
   npx eas-cli@latest credentials
   ```
   Android → development → **Google Service Account** → **Manage your Google Service Account Key for Push Notifications (FCM V1)** → **Upload** → 5번에서 받은 JSON 파일 선택

### 3-3. 개발용 앱 만들어서 설치
1. 터미널에서:
   ```bash
   npx expo install expo-dev-client
   npx eas-cli@latest build --profile development --platform android
   ```
   처음이면 설정 질문이 나옵니다. 모두 Enter(기본값). 빌드는 Expo 서버에서 15~30분 걸려요.
2. 끝나면 나오는 링크(또는 QR)를 안드로이드 휴대폰으로 열어 앱을 설치합니다.
3. 컴퓨터에서 `npx expo start` → 휴대폰에서 설치한 **Inspecmate** 앱을 열고 같은 Wi-Fi에서 연결
4. 로그인하면 "알림 허용" 창이 뜹니다 → **허용**
5. Supabase **Table Editor → push_tokens** 에 내 계정의 `ExponentPushToken[...]` 이 보이면 준비 완료
6. 다른 계정(웹)으로 의뢰를 등록하거나 채팅을 보내면 휴대폰에 알림이 옵니다.

> 아이폰은 Apple 개발자 계정(연 A$149)이 있어야 빌드할 수 있어요. 앱 스토어 출시 준비 때 같이 하면 됩니다.

---

## 문제가 생기면

| 증상 | 확인할 것 |
| --- | --- |
| 채팅 버튼이 안 보임 | 결제가 끝나 Mate가 배정된 의뢰에서만 보여요. 모집 중·취소된 의뢰에는 없어요. |
| 메시지 보낼 때 "relation messages does not exist" | 1단계 SQL을 아직 실행하지 않았어요. |
| 메시지 보낼 때 "permission denied" / "row-level security" | 그 의뢰의 의뢰인이나 배정된 Mate 계정이 아니에요. |
| push_tokens 표가 비어 있음 | 웹·Expo Go에서는 토큰이 안 생겨요. 3단계의 개발용 앱에서 로그인하고 알림을 허용했는지 확인. `app.json`에 projectId가 있는지 확인. |
| notifications 표엔 있는데 알림이 안 옴 | 3-2단계(Firebase, FCM 키 업로드)를 확인하세요. 휴대폰 설정에서 Inspecmate 알림이 켜져 있는지도 확인. |

---

## 직거래 방지 (채팅 SQL 다음에 한 번 실행)

`supabase/migrations/20261206040000_chat_guard.sql`을 SQL Editor에서 Run 하면:

- 채팅에 **전화번호·이메일·링크**를 쓰면 저장 전에 `[연락처 숨김]`으로 바뀝니다. (숫자 사이 띄어쓰기, "at/dot"으로 쓴 이메일도 잡아요. 완벽하진 않아요)
- 연락처를 가렸거나 카톡·WhatsApp·현금·계좌 같은 말이 들어간 메시지는 **flagged**로 표시돼요.
  - 확인: **Table Editor → messages** 에서 `flagged` = true로 필터
  - 사람별 횟수: SQL Editor에서 `select * from flagged_chat_senders;`
- 의뢰 **완료 7일 뒤** 채팅을 닫아요(지난 메시지는 계속 볼 수 있어요).
- 약관 8조와 개인정보 처리방침에 같은 내용이 들어갔어요.

여러 번 실행해도 괜찮아요.

---

## 채팅 사진 보내기 (직거래 방지 SQL 다음에 한 번 실행)

`supabase/migrations/20261208000000_chat_photos.sql`을 SQL Editor에서 Run 하면 채팅 입력창 왼쪽 📷 버튼으로 사진을 보낼 수 있어요. (휴대폰은 "촬영" 버튼으로 바로 찍기도 가능)

- 사진은 비공개 저장소 `chat-photos`에 저장되고 그 의뢰의 의뢰인과 Mate만 볼 수 있어요. 한 장 최대 5MB.
- 사진을 누르면 크게 볼 수 있어요.
- 사진 속 글자(예: 사진으로 찍은 전화번호)는 자동으로 가리지 못해요.
- 여러 번 실행해도 괜찮아요.

---

## 가까운 Mate에게만 새 의뢰 알림 (5km → 30분 뒤 10km)

의뢰가 올라오면 매물에서 **5km 안**에 "알림 위치"를 저장한 Mate에게 먼저 알림이 가요. **30분** 동안 아무도 지원하지 않으면 **5~10km** Mate와 알림 위치를 아직 안 정한 Mate에게 한 번 더 가요. 처음 받은 Mate에게는 다시 보내지 않아요. 알림 내용에 거리도 나와요(예: "New Farm (2.3 km)").

**Mate 위치는 어떻게 정하나요?** Mate가 앱의 "Find jobs" 화면 맨 위 **"Use my current location"(지금 위치로 저장)** 버튼을 한 번 누르면 돼요. 휴대폰 GPS 위치를 약 100m 단위로 저장하고, 본인만 볼 수 있어요. 자주 일하는 곳이 바뀌면 "Update to here"로 바꾸면 돼요. 저장해 두면 일감 목록에 거리(km)도 보이고 가까운 순으로 정렬돼요.

> 매물 주소를 지도에서 못 찾으면(오타 등) 예전처럼 모든 Mate에게 바로 알림이 가요.

### 적용 순서 (먼저 48시간 자동 확정 SQL과 채팅·푸시 SQL이 실행돼 있어야 해요)

1. **서버 함수 배포**: 새 zip을 푼 `inspecmate` 폴더에서 터미널을 열고
   ```
   npx supabase functions deploy --use-api
   ```
   (새 함수 `job-alerts`가 올라가고, `check-in`도 같이 다시 올라가요.)
2. **SQL 실행**: Supabase 대시보드 → SQL Editor → New query → `supabase/migrations/20261208020000_job_alerts.sql` 내용을 붙여넣고 **Run**. "Success"가 나오면 끝이에요. 여러 번 실행해도 괜찮아요.
3. **앱 실행**: `npx expo start -c` 로 새 코드로 실행 → Mate 화면 "Find jobs"에서 "Use my current location" 누르기.

### 확인 방법
- 다른 계정(의뢰인)으로 의뢰를 등록 → 1분 안에 근처 Mate 휴대폰/알림 목록에 "New inspection request"(새 인스펙션 의뢰)가 오는지 확인.
- Supabase → Edge Functions → `job-alerts` → Logs에서 `{"stage":1,"sent":1}` 같은 줄이 보이면 정상이에요(sent = 보낸 Mate 수).
- 거리 기준을 바꾸고 싶으면 SQL의 `job_alert_near_km`(5), `job_alert_far_km`(10), `job_alert_expand_after`(30분) 숫자만 바꿔서 다시 Run 하면 돼요.
