# 주소 자동완성 켜기 (Google Places API)

주소 칸에 "21a phil"처럼 몇 글자 치면 실제 주소 목록이 떠요. 하나 고르면 **주소 + Suburb + 우편번호**가 한 번에 채워져요.
- 목록에 없거나(호실 번호 등) 검색이 안 될 때는 지금처럼 직접 쓰면 돼요.
- "9/21 phil"처럼 호실 번호를 먼저 치고 고르면 호실 번호(9/)는 그대로 남아요.
- Google 키는 **서버(Supabase)에만** 있어요. 앱에는 보이지 않아요. (지금 쓰는 GOOGLE_MAPS_API_KEY를 같이 써요)
- 아래 설정을 하기 전에는 목록만 안 뜨고, 신청은 그대로 돼요.

## 비용 (2026년 12월 Google 공식 가격표 확인)
- 자동완성 검색(Autocomplete Requests): **한 달 10,000번 무료**, 넘으면 1,000번당 약 US$2.83
- 고른 주소 불러오기(Place Details Essentials): **한 달 10,000번 무료**, 넘으면 1,000번당 약 US$5
- 앱은 4글자부터, 치는 걸 멈추고 0.4초 뒤에만 찾아서 주소 하나에 보통 3~5번 검색해요.
- **서버 하루 한도**: 전체 300번, 한 사람 60번 (넘으면 그날은 목록만 안 뜨고 직접 쓰기). 한 달 최대 약 9,000번이라 무료 범위 안이에요.
- 무료체험 크레딧(2027-03-10까지) 동안은 어차피 카드에서 돈이 나가지 않아요.

## 1. Places API (New) 켜기 (2분)
1. <https://console.cloud.google.com> → 위쪽 프로젝트가 **Inspecto**인지 확인
2. 검색창에 `Places API (New)` → **Places API (New)** 클릭 → 파란 **Enable**
   - 이름에 (New)가 붙은 걸 고르세요. 그냥 "Places API"(옛날 것)는 아니에요.

## 2. 지금 키에 Places API (New) 허용하기 (2분)
1. 검색창에 `Credentials` → **APIs & Services → Credentials**
2. 키 목록에서 `inspecto-server-geocoding` 클릭
3. **API restrictions** 목록 열기 → **Places API (New)**도 체크 (Geocoding API는 그대로 체크) → **OK** → **Save**
   - 저장 후 적용까지 몇 분 걸릴 수 있어요.

## 3. SQL 실행 (1분)
Supabase → **SQL Editor** → `supabase_address_search.sql` 내용 붙여넣기 → **Run** (여러 번 해도 안전)

## 4. 서버 함수 올리기 (2분)
새 앱 폴더(`package.json` 있는 폴더)에서 PowerShell:
```bash
npx supabase functions deploy address-search --use-api
```

## 5. 확인
앱 → 의뢰하기 → 주소 칸에 `21 phillips st` 쳐 보기 → 목록이 뜨고, 고르면 Suburb가 "Spring Hill QLD 4000"으로 바뀌면 성공이에요.
목록이 안 뜨면 Supabase → Edge Functions → address-search → **Logs**에서 `address-search:` 줄을 보내 주세요.

## (선택) 한도 바꾸기
Supabase → Edge Functions → **Secrets**에 `ADDRESS_DAILY_MAX`(전체 하루), `ADDRESS_USER_DAILY_MAX`(한 사람 하루) 숫자를 넣으면 바뀌어요.
