# 가입·인증 메일·이메일/비밀번호 찾기 적용 안내 (PR 57)

바뀐 점
1. 회원가입: **비밀번호 확인** 칸이 생겼고, 비밀번호 칸 오른쪽 **눈 아이콘**을 누르면 입력한 비밀번호가 보여요. 두 칸이 다르면 빨간 글씨로 알려 줘요.
2. 인증 메일 링크를 누르면 **버튼 없이 바로 인증 → 로그인 → 홈**으로 들어가요 ("이메일 인증 완료" 화면이 잠깐 보인 뒤 이동).
   - 휴대폰 앱에서 가입했으면 링크가 웹 주소(app.inspectorentals.com.au)로 열려요. (메일 앱은 exp://, inspecmate:// 같은 앱 주소 링크를 열지 못해서 예전에 안 됐던 거예요.)
   - 인증이 끝나고 앱으로 돌아가면 앱이 **자동으로 로그인**돼요. 다른 기기(PC)에서 링크를 눌러도 괜찮아요.
   - 링크가 안 열리면 메일에 있는 **숫자 코드**를 앱에 넣어도 인증돼요.
3. 로그인 화면에 **이메일(아이디) 찾기**, **비밀번호 찾기**가 생겼어요.
   - 이메일 찾기: 가입할 때 적은 이름을 넣으면 `yc****@naver.com` 처럼 일부를 가려서 보여 줘요.
   - 비밀번호 찾기: 이메일을 넣으면 메일이 와요. 메일 링크를 누르거나, 앱에 메일 속 코드 + 새 비밀번호(두 번)를 넣으면 바로 로그인돼요.

---

## 1. PR 머지
GitHub에서 PR 57 → **Merge pull request** → **Confirm merge**.

## 2. SQL 실행 (이메일 찾기용, 1번만)
Supabase → 왼쪽 **SQL Editor** → **New query** → `supabase_find_email.sql` 내용을 전부 붙여넣기 → **Run**.
"Success. No rows returned" 이 나오면 끝이에요.

## 3. Redirect URLs 확인
Supabase → **Authentication** → **URL Configuration** → **Redirect URLs** 에 아래 두 줄이 있는지 확인 (없으면 **Add URL** 로 추가):
- `https://app.inspectorentals.com.au/**`
- `http://localhost:8081/**`

## 4. 메일 템플릿 2개 바꾸기
Supabase → **Authentication** → **Emails** (또는 Email Templates)

### (1) Confirm signup
**Subject**: `Inspecto 이메일 인증 / Confirm your email`
**Body** (Source 칸 내용을 전부 지우고 붙여넣기):
```html
<h2>Inspecto에 오신 걸 환영해요 / Welcome to Inspecto</h2>
<p>아래 버튼을 누르면 가입이 끝나요. / Tap the button to finish signing up.</p>
<p><a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=email" style="display:inline-block;padding:12px 20px;background:#0F6B5C;color:#ffffff;border-radius:8px;text-decoration:none;font-weight:bold">이메일 인증하기 / Confirm my email</a></p>
<p>링크가 안 열리면 앱에 이 코드를 넣어 주세요. / Link won't open? Enter this code in the app:</p>
<p style="font-size:24px;font-weight:bold;letter-spacing:4px">{{ .Token }}</p>
```
→ **Save changes**

### (2) Reset password (Reset Password)
**Subject**: `Inspecto 비밀번호 재설정 / Reset your password`
**Body**:
```html
<h2>Inspecto 비밀번호 재설정 / Reset your password</h2>
<p>아래 버튼을 눌러 새 비밀번호를 만들어 주세요. / Tap the button to set a new password.</p>
<p><a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=recovery" style="display:inline-block;padding:12px 20px;background:#0F6B5C;color:#ffffff;border-radius:8px;text-decoration:none;font-weight:bold">새 비밀번호 만들기 / Set a new password</a></p>
<p>또는 앱에 이 코드를 넣어 주세요. / Or enter this code in the app:</p>
<p style="font-size:24px;font-weight:bold;letter-spacing:4px">{{ .Token }}</p>
<p>요청하지 않았다면 이 메일은 무시해 주세요. / If you didn't ask for this, you can ignore this email.</p>
```
→ **Save changes**

## 5. 새 zip으로 앱 실행
1. `inspecmate-app-live-account.zip` 을 **새 폴더**에 압축 풀기 (예: `Desktop\v29`)
2. 그 폴더에서 터미널(PowerShell) 열고 `npm install`
3. `npx expo start` → 휴대폰 Expo Go로 QR 찍기. PC 웹으로 보려면 터미널에서 `w`
   (서버 함수 배포는 필요 없어요)

## 6. 시험
A. **PC 웹 (새 화면 확인)**: `w` 로 열린 http://localhost:8081 에서 새 이메일로 가입 → 비밀번호 확인 칸·눈 아이콘 확인 → 메일 링크 클릭 → "이메일 인증 완료" 뒤 자동으로 홈.
B. **휴대폰**: 앱에서 가입 → "메일함을 확인해 주세요" 화면 → 메일 링크 클릭(웹에서 인증) → 앱으로 돌아오면 자동 로그인. 또는 메일 속 숫자 코드를 앱에 입력.
C. **이메일 찾기**: 로그인 화면 → 이메일(아이디) 찾기 → 가입한 이름 입력.
D. **비밀번호 찾기**: 로그인 화면 → 비밀번호 찾기 → 이메일 입력 → 메일 속 코드 + 새 비밀번호 두 번 → 저장하면 바로 로그인.

## ⚠️ 실제 웹 사이트(app.inspectorentals.com.au)는 1월 1일부터
Netlify 무료 크레딧이 바닥나서 실제 웹 앱은 1/1 충전 뒤 **Publish** 해야 새 화면이 나와요.
그 전까지 휴대폰에서 링크를 누르면 예전 화면("이메일 인증하기" 버튼)이 열려요. 버튼을 누르면 인증은 되고 앱은 자동 로그인돼요.
비밀번호 재설정 링크는 1/1 전엔 웹에서 안 열리니, **메일 속 코드를 앱에 넣는 방법**으로 시험해 주세요.
