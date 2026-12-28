# 채팅 메시지 알림 (메일 + 안드로이드 휴대폰 푸시)

2026-12-28 YC: "메세지를 보냈으면, 메세지 알람을 받아야 되지 않아?" → 둘 다 만들기

## 무엇이 바뀌나요
- **안 읽은 메시지 메일**: 상대가 보낸 메시지를 5분 동안 안 읽으면 메일을 **한 통만** 보내요.
  메시지가 여러 개 와도 한 통이고, 채팅을 열어 읽은 뒤 새 메시지가 오면 그때 다시 한 통이에요.
  최근 메시지 3개까지 메일에 보여 줘요(연락처·욕설은 이미 가려진 상태).
- 보내지 않는 경우: 서로 차단한 사이, 관리자가 가린 메시지, 정지·삭제된 계정, 메일을 끈 사람, 24시간보다 오래된 메시지.
- **내 정보 > 알림**에 "안 읽은 채팅 메시지를 이메일로 받기" 스위치가 생겨요(의뢰인·Mate 모두, 기본 켜짐).
- 읽음이 서버에도 저장돼요. 휴대폰에서 읽으면 웹에서도 "새 메시지" 표시가 사라져요.
- **휴대폰 푸시**: 코드는 이미 있어요. Firebase 파일만 연결해서 새 안드로이드 앱을 만들면, 앱을 닫아도
  새 메시지·지원·배정·리포트 등 모든 알림이 휴대폰에 와요. 아이폰은 Apple 가입 뒤에 해요.

## 1부. 메일 (지금 바로)
1. PR을 머지해요.
2. Supabase > SQL Editor에 `supabase_chat_unread_email.sql`을 붙여넣고 Run. (함수 배포 없음)
3. 새 zip을 새 폴더에 풀고 안쪽 `inspecmate`에서 `npm install` → `npx expo start` → **w**.
4. 시험: 계정 A로 메시지를 보내고, 계정 B는 채팅을 열지 말고 6분 기다려요 → B의 가입 메일함에 메일 1통.
   스팸함도 확인해 주세요. 메시지를 더 보내도 메일은 더 안 와요. B가 채팅을 열고 나서 A가 다시 보내면 5분 뒤 또 1통.

## 2부. 안드로이드 휴대폰 푸시 (Firebase 연결)
비밀 파일 주의: **서비스 계정 키**(이름에 `firebase-adminsdk`가 들어간 .json)는 채팅·GitHub에 절대 올리지 마세요.
`google-services.json`은 공개돼도 괜찮은 정보라 채팅에 올려 주셔도 돼요.

1. https://console.firebase.google.com 에 **inspectorentals@gmail.com**으로 로그인 → **프로젝트 만들기** →
   이름 `Inspecto` → Google 애널리틱스는 **끄기** → 만들기.
2. 프로젝트 첫 화면에서 **안드로이드 아이콘(앱 추가)** → 패키지 이름 `au.com.inspectorentals.app`, 닉네임 `Inspecto` → **앱 등록**
   → **google-services.json 다운로드** → 나머지 단계는 **다음 / 콘솔로 이동**으로 넘어가요.
3. 받은 `google-services.json`을 이 채팅에 올려 주세요. 제가 코드에 넣고 새 zip을 만들어 드려요.
4. Firebase 왼쪽 위 **톱니바퀴 > 프로젝트 설정 > 서비스 계정** 탭 → **새 비공개 키 생성** → **키 생성**.
   .json 파일이 내려받아져요. `문서\inspecto-keys` 같은 따로 된 폴더에 보관해요(앱 폴더 안에 두지 않기).
5. https://expo.dev → **inspecto-rentals / inspecmate** 프로젝트 → 왼쪽 **Credentials** → **Android** →
   `au.com.inspectorentals.app` → **FCM V1 service account key** 의 **Add a service account key** →
   4번 파일 업로드 → 저장.
6. 새 zip(google-services.json 포함)을 새 폴더에 풀고 안쪽 `inspecmate`에서:
   `npm install` → `npx eas-cli@latest build --profile production --platform android`
   (15~20분). 끝나면 나오는 링크에서 **.aab** 파일을 받아요.
7. Play Console → **테스트 > 비공개 테스트 > Alpha** → **새 버전 만들기** → .aab 업로드 →
   출시 노트 `Chat notifications on your phone` → 다음 → 저장 → **게시 개요**에서 검토 보내기.
   같은 Alpha 트랙에 새 버전을 올리는 건 14일 테스트를 끊지 않아요. **트랙을 일시 중지하거나 테스터를 빼지는 마세요.**
8. 승인되면(보통 몇 시간~하루) 테스터 휴대폰의 Play 스토어에서 Inspecto를 **업데이트** → 앱을 열고 로그인 →
   "알림 허용"을 눌러요. 그다음부터 앱을 닫아도 알림이 와요.
9. 시험: 휴대폰 앱을 완전히 닫고, PC에서 다른 계정으로 그 사람에게 메시지 → 휴대폰에 알림이 오고, 누르면 그 채팅이 열려요.

## 참고
- 푸시가 오는 휴대폰에서도 5분 동안 안 읽으면 메일은 가요(놓치지 않게). 줄이고 싶으면 나중에 "푸시 받는 사람은 메일 빼기"로 바꿀 수 있어요.
- 메일은 Resend 무료 한도(하루 100통, 월 3,000통) 안에서 다른 알림 메일과 함께 써요.
