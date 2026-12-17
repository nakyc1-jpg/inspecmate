# 매물 링크 자동 채우기 개선 (v2) 적용하기 (약 10분)

## 무엇이 좋아졌나요
1. **공유 버튼으로 복사한 글도 OK**: "Check out this property… https://…" 처럼 글이 붙어 있어도 링크만 골라내요. `https://`가 빠진 `www.domain.com.au/…`도 받아요.
2. **짧은 공유 링크**: 다른 주소를 거쳐 매물 페이지로 넘어가는 링크도 끝까지 따라가서 읽어요(서버는 넘어가는 주소만 보고, 중간 페이지 본문은 읽지 않아요).
3. **realestate.com.au 집 정보 링크**(`/property/12-smith-st-west-end-qld-4101`)에서 주소·Suburb·우편번호를 바로 채워요.
4. **PC용 "Inspecto로 보내기" 버튼**(웹): 한 번만 북마크바에 끌어다 놓으면, 매물 페이지에서 누를 때마다 정보가 채워진 새 의뢰 화면이 열려요. realestate.com.au도 주소·임대료·인스펙션 시간까지 채워져요. (사용자가 Ctrl+A → 복사 → 붙여넣기 하던 걸 한 번에 해 주는 것이에요.)
5. allhomes, homely, realestateview, rent.com.au, view.com.au 링크도 서버가 읽어 봐요(링크 미리보기 수준). 막히면 지금처럼 붙여넣기 상자가 나와요.

## 1. PR 머지
GitHub에서 PR을 **Merge** 하세요. 웹앱은 자동 배포가 켜져 있지만, Netlify 크레딧 때문에 **1월 1일 Publish 때 실제 사이트에 반영**돼요. 그 전에는 PR의 deploy-preview 주소에서 시험할 수 있어요.

## 2. 서버 함수 올리기 (3분)
새 zip(`inspecmate-app-live-autofill.zip`)을 **새 폴더**에 풀고, `package.json`이 보이는 폴더에서 PowerShell:
```bash
npm install
npx supabase login
npx supabase link --project-ref hpkapekeeihjtiigihlo
npx supabase functions deploy listing-lookup --use-api
```
SQL은 실행할 것이 없어요.

## 3. 시험 (5분)
**웹(PC)**
1. New request → realestate.com.au 링크 붙여넣기 → 노란 상자 아래 **Inspecto로 보내기** 초록 버튼이 보여요.
2. 그 버튼을 브라우저 **북마크바로 끌어다 놓기** (북마크바가 안 보이면 Ctrl+Shift+B).
3. realestate.com.au 매물 페이지를 열고 북마크바의 **Inspecto로 보내기** 클릭 → 새 탭에 주소·Suburb·임대료·인스펙션 시간이 채워지면 성공.
   - 로그인 화면이 먼저 나오면 로그인 후 New request로 가면 채워져 있어요.

**휴대폰**
1. Domain 앱(또는 realestate 앱)에서 매물 → **공유 → 복사**.
2. Inspecto 앱 New request의 링크 칸에 그대로 붙여넣기 → 칸에 링크만 남고 정보가 채워지면 성공.

## 솔직하게: 아직 안 되는 것
- **휴대폰 + realestate.com.au**: 사이트가 자동 읽기를 강하게 막아서 Suburb만 채워져요. 지금은 붙여넣기 상자를 써야 해요. (다음 단계 후보: 앱 안에서 매물 페이지를 열어 보여주고 "이 정보 가져오기" 버튼으로 채우기. 개발 빌드에서 시험 필요)
- **Domain 공식 API**: 가장 깔끔하고 약관상 안전한 방법이에요. developer.domain.com.au에서 BENEFLOW·hello@inspectorentals.com.au로 가입 → 프로젝트 만들고 Listings API 신청. 쓰려면 "Powered by Domain" 표시, 원래 매물 링크 표시 같은 조건이 있어요. 승인되면 키만 받아서 연결해 드릴게요.
- realestate.com.au는 일반 개발자용 공개 매물 API가 없어요.
