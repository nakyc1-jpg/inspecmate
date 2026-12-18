# 주변 Mate 새 의뢰 알림 (앱 안 배너 + 이메일) 적용 방법

## 왜 알림이 안 왔나요
새 의뢰 알림은 지금까지 **휴대폰 푸시**로만 보냈어요. 그런데 푸시는 스토어 앱이나 개발 빌드(EAS)에서만 동작하고,
Expo Go(안드로이드)와 웹에서는 동작하지 않아요. 그래서 지금은 어떤 Mate도 알림을 못 받았어요.
(진짜 휴대폰 푸시는 스토어 준비 때 `eas init` 후 앱을 빌드하면 같은 알림이 그대로 휴대폰으로 가요.)

## 무엇이 바뀌나요
- **앱 안 알림 배너**: Mate가 앱(웹·Expo Go 포함)을 열어 두면 화면 위에 "🔔 새 인스펙션 의뢰 · Toowong (1.2 km) · …" 배너가 떠요. 누르면 그 일감으로 가요. 채팅·배정 등 다른 알림도 같이 떠요.
- **이메일 알림**: 새 의뢰·금액 올림(부스트) 알림을 Mate 가입 이메일로도 보내요 (no-reply@mail.inspectorentals.com.au). Mate는 **일감 찾기 > 알림 위치** 카드에서 끌 수 있어요.
- 거리 규칙은 그대로예요: 알림 위치 5km 안 Mate 먼저 → 30분 동안 지원자가 없으면 10km까지 + 알림 위치를 안 정한 Mate. 주소를 지도에서 못 찾으면 모든 Mate에게.
- 정지된 계정에는 안 보내요.

## 1단계: SQL 실행
1. Supabase 대시보드 → **SQL Editor** → **New query**
2. 프로젝트 파일 `inspecmate/supabase_mate_alerts.sql` 전부 복사 → 붙여넣기 → **Run** → "Success" 나오면 성공

## 2단계: Resend API 키 넣기 (이메일 알림용)
1. https://resend.com 로그인 → 왼쪽 **API Keys** → **Create API Key**
   - Name: `inspecto-mate-alerts`, Permission: **Sending access**, Domain: `mail.inspectorentals.com.au` → **Add**
2. 나오는 키(`re_` 로 시작)를 **복사**해요 (한 번만 보여요).
3. 프로젝트 파일 `inspecmate/supabase_resend_key.sql` 을 메모장으로 열어 `re_여기에_키를_붙여넣기` 를 복사한 키로 바꿔요.
4. SQL Editor에 붙여넣고 **Run** → "Success" 나오면 끝. (이 파일은 키가 들어 있으니 다른 곳에 올리지 마세요)

## 3단계: PR 머지 + 휴대폰 앱
1. PR 페이지에서 **Merge pull request** → **Confirm merge**
2. `inspecmate-app-live-mate-alerts.zip` 을 **새 폴더**에 풀고, 그 안의 `inspecmate` 폴더에서
   ```
   npm install
   npx expo start
   ```
   서버 함수(functions) 배포는 필요 없어요.
- 웹 앱(app.inspectorentals.com.au)은 1월 1일 Netlify Publish 전까지 옛 버전이라 배너가 안 떠요. 이메일은 SQL만 하면 바로 가요.

## 확인해 보기
1. Mate 계정: **일감 찾기**에서 알림 위치가 저장돼 있는지, 그 아래 "가까운 새 의뢰를 이메일로도 받기"가 체크돼 있는지 확인.
2. 다른 기기(또는 PC 브라우저)에서 의뢰인 계정으로 Mate 위치 5km 안 주소로 의뢰 등록.
3. 몇 초 안에 Mate 앱 화면 위에 🔔 배너, 1분 안에 Mate 이메일 도착 (스팸함도 확인).
4. 안 오면: Supabase → Edge Functions → **job-alerts** → Logs 에서 그 시각 줄을 복사해서 알려 주세요.

## 참고
- 의뢰인과 Mate가 같은 계정이면 자기 의뢰 알림은 안 가요.
- 이메일은 Resend 무료 요금제 한도 안에서 보내요. Mate가 많아지면 Resend 대시보드에서 사용량을 보고 유료로 올려요.
