# 채팅 직거래 막기 2단계 + 관리자 화면 (적용 방법)

## 무엇이 바뀌나요
1. **메신저 아이디 가리기**: "내 카톡아이디는 dkdkk", "wechat: abc123", "line id kim", "@kim88", "abc 카톡으로" 같은 글은 상대에게 `[연락처 숨김]`으로 보여요. (전화번호·이메일·링크는 원래대로 가려요.)
2. **보낸 사람에게 경고**: 앱 밖 거래로 보이는 글(메신저, 현금·계좌 이체, "번호 알려주세요" 등)을 보내면 보낸 사람 화면에 경고 창이 떠요. "경고 N회째"도 보여줘요. 상대방에게는 경고가 안 보여요.
3. **위반 기록**: 그런 메시지는 원래 글 그대로 기록돼요.
4. **관리자 화면**: 내 정보 → 관리자 → 채팅 위반 기록. 사람별로 몇 번 어겼는지, 원래 글, 상대에게 보인 글, 이유, 시간, 어느 집 의뢰였는지 보여요. **계정 정지** 버튼도 있어요. 정지된 사람은 채팅·새 의뢰·Mate 지원을 못 해요 (지난 대화 읽기는 가능).

완벽하지는 않아요. 아이디를 띄어 쓰거나 한글로 풀어 쓰면 못 잡을 수 있어요. 그래서 기록과 정지가 같이 있어요.

## 적용 순서

### 1단계: SQL 실행
1. Supabase 대시보드 → 왼쪽 **SQL Editor** → **New query**
2. `supabase_chat_guard_v2.sql` 파일 내용을 전부 붙여넣고 **Run**
3. "Success" 나오면 끝 (여러 번 실행해도 괜찮아요)

### 2단계: 내 계정을 관리자로 만들기
SQL Editor에서 새 쿼리를 열고, 이메일만 내 가입 이메일로 바꿔서 **Run**:

```sql
update public.profiles set is_admin = true
where id = (select id from auth.users where email = '내이메일@example.com');
```

"Success. 1 row" 처럼 1이 나오면 성공이에요. 0이면 이메일이 다르게 적힌 거예요.

### 3단계: 새 앱 zip
- 새 폴더에 zip을 풀고, 예전처럼 `npm install` → `npx expo start`
- 앱에서 **로그아웃 후 다시 로그인** (관리자 표시를 새로 읽어요)
- 내 정보(오른쪽 위 사람 아이콘) 아래에 **관리자 → 채팅 위반 기록**이 보이면 성공

### 4단계: 웹 버전 (PC에서 관리자 화면 보기 편해요)
- Netlify → splendid-clafoutis 사이트 → **Deploys** → 웹 zip을 푼 폴더를 끌어다 놓기
- `https://app.inspectorentals.com.au/admin` 에서 바로 열려요

## 시험해 보기
- 의뢰인 계정과 Mate 계정으로 채팅에서 "내 카톡아이디는 test123" 보내기
- 보낸 쪽: 경고 창 + 글이 `내 [연락처 숨김]` 으로 보임
- 관리자 화면: 그 사람 1회, 원래 글 "내 카톡아이디는 test123" 보임

## 관리자 해제
```sql
update public.profiles set is_admin = false
where id = (select id from auth.users where email = '내이메일@example.com');
```
