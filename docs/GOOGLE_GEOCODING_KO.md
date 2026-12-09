# Google 주소 찾기(Geocoding) 켜기

집 주소를 지도 좌표로 바꾸는 기능을 Google로 바꿉니다. 좌표는 **GPS 체크인**과 **근처 Mate에게 새 의뢰 알림**에 쓰여요.

- 키를 넣기 전에는 지금처럼 무료 OpenStreetMap으로 찾아요. 앱은 그대로 동작해요.
- Google에 문제가 생겨도(한도 초과, 카드 문제 등) 자동으로 OpenStreetMap으로 넘어가요.
- 키는 **서버(Supabase)에만** 넣어요. 앱 코드나 `.env`에는 넣지 마세요.

전체 **약 30분** 걸려요. 위에서부터 순서대로 하세요.

---

## 비용 (2026년 12월 확인)
- 매달 **10,000건까지 무료**, 넘으면 1,000건당 약 **US$5**. ([Google 가격표](https://developers.google.com/maps/billing-and-pricing/march-2025))
- 우리 앱은 의뢰 1건당 보통 1번만 찾아요. 아래 5단계에서 **하루 300건 한도**를 걸면 한 달 최대 약 9,300건이라 무료 범위를 넘지 않아요.

---

## 1. Google Cloud 가입 (5분)
1. 컴퓨터 브라우저에서 <https://console.cloud.google.com> 을 엽니다.
2. 구글 계정으로 로그인합니다. (앱 운영용 계정을 쓰는 걸 추천해요)
3. 처음이면 국가 **Australia** 선택, 약관 동의 → **Agree and continue**.

## 2. 결제(카드) 등록 (5분)
1. 위쪽 검색창에 `Billing` 입력 → **Billing** 클릭.
2. **Create account**(또는 **Start free trial / Start free**) 클릭.
3. 계정 유형은 **Individual**(개인) 또는 사업자면 **Business**, 주소, 카드 정보 입력 → **Start free / Submit**.
   - 처음 가입이면 **US$300 무료 체험 크레딧**(90일)을 줘요. 체험 중에는 카드에서 돈이 나가지 않아요.
   - ⚠️ 90일 뒤 체험이 끝나면 화면 위에 **Activate full account**(정식 계정 전환) 안내가 떠요. 이걸 눌러야 Google 주소 찾기가 계속 동작해요. 안 눌러도 앱은 OpenStreetMap으로 계속 돌아가요.

## 3. 프로젝트 만들기 (2분)
1. 화면 맨 위 왼쪽의 프로젝트 선택 칸(“Select a project”) 클릭 → **New project**.
2. Project name: `Inspecto` → **Create**.
3. 만들어지면 위쪽 프로젝트 칸에 **Inspecto**가 선택되어 있는지 확인하세요. (이후 단계는 모두 이 프로젝트 안에서)
4. 결제 연결 확인: 검색창에 `Billing` → 이 프로젝트에 방금 만든 결제 계정이 연결되어 있으면 OK. “This project has no billing account”가 보이면 **Link a billing account** → 2단계 계정 선택.

## 4. Geocoding API 켜기 (2분)
1. 검색창에 `Geocoding API` 입력 → 결과에서 **Geocoding API** (Google Maps Platform) 클릭.
2. 파란 **Enable** 버튼 클릭. (이미 **Manage**라고 나오면 켜져 있는 거예요)

## 5. 하루 사용 한도 걸기 (3분) — 요금 폭탄 방지
1. Geocoding API 화면에서 **Quotas & System Limits**(또는 **Quotas**) 탭.
2. 목록에서 **Requests per day** 줄을 찾아 오른쪽 연필(✏️) 또는 ⋮ → **Edit quota**.
3. 값에 `300` 입력 → **Submit / Done**.
   - 하루 300건을 넘으면 Google이 그날은 거절하고, 앱은 자동으로 OpenStreetMap을 써요.
   - 나중에 의뢰가 많아지면 이 숫자를 올리면 돼요.

## 6. API 키 만들고 잠그기 (5분)
1. 검색창에 `Credentials` → **APIs & Services → Credentials**.
2. 위쪽 **+ Create credentials → API key**.
3. 키가 만들어지면 **Edit API key**(또는 키 이름 클릭)로 들어갑니다.
4. **Name**: `inspecto-server-geocoding`
5. **Application restrictions**: **None** 그대로 두세요. (서버에서만 쓰는 키라 앱/웹사이트 제한을 걸면 오히려 동작하지 않아요)
6. **API restrictions**: **Restrict key** 선택 → 목록에서 **Geocoding API**만 체크 → **OK**.
7. **Save**.
8. **Show key**로 키(`AIza...`로 시작)를 복사해 둡니다. 메모장에만 잠깐 붙여두고, 카톡·이메일 등으로 보내지 마세요.

## 7. 예산 알림 메일 걸기 (3분) — 선택이지만 추천
1. 검색창에 `Budgets` → **Billing → Budgets & alerts** → **Create budget**.
2. Name `Inspecto maps`, Projects: **Inspecto** → **Next**.
3. Budget type **Specified amount**, 금액 `5` (A$5) → **Next**.
4. 알림 50%, 90%, 100% 그대로 → **Finish**.
   - 예산은 **메일로 알려주기만** 하고 사용을 멈추지는 않아요. 실제로 막는 건 5단계 한도예요.

## 8. Supabase에 키 넣기 (2분)
새 앱 폴더(`package.json`이 있는 폴더)에서 PowerShell을 열고 입력하세요. `AIza...` 부분을 6단계에서 복사한 키로 바꾸세요.
```bash
npx supabase secrets set GOOGLE_MAPS_API_KEY=AIza...
```
- “not logged in” / “project not linked”가 나오면 먼저:
  ```bash
  npx supabase login
  npx supabase link --project-ref hpkapekeeihjtiigihlo
  ```
- 명령어 대신 화면으로 하려면: Supabase 대시보드 → **Edge Functions** → **Secrets** → **Add new secret** → Name `GOOGLE_MAPS_API_KEY`, Value에 키 → **Save**.
- 이름은 꼭 `GOOGLE_MAPS_API_KEY` 그대로(대문자, 밑줄)여야 해요.

## 9. 서버 함수 다시 올리기 (2분)
```bash
npx supabase functions deploy --use-api
```

## 10. 확인 (3분)
1. 앱에서 의뢰인으로 **새 의뢰**를 하나 등록합니다. (실제 브리즈번 주소, 예: `3/19 ...` 같은 유닛 주소도 OK)
2. 1분쯤 뒤 Supabase → **Table Editor → jobs** → 방금 의뢰 줄의 `lat`, `lng`에 숫자가 있고 `geo_precision`이 `exact`면 성공.
3. Google Cloud → **Geocoding API → Metrics**에서 요청 수가 1 늘었으면 Google로 찾은 거예요.

---

### 문제가 생기면
| 증상 | 확인할 것 |
| --- | --- |
| Metrics에 요청이 안 잡힘 | 8단계 이름이 `GOOGLE_MAPS_API_KEY`인지, 9단계 배포를 했는지 |
| Supabase **Edge Functions → Logs**에 `REQUEST_DENIED` | 4단계 Enable 했는지, 6단계에서 Geocoding API를 체크했는지, 3단계 결제 연결 |
| Logs에 `OVER_QUERY_LIMIT` | 5단계 하루 한도에 걸림 → 그날은 OpenStreetMap 사용 (정상) |
| `geo_precision`이 `none` | Google·OpenStreetMap 둘 다 못 찾음. **Edge Functions → job-alerts → Logs**에서 `geocode`로 시작하는 줄을 확인하세요(`REQUEST_DENIED`면 키·결제 문제, `osm http 403/429`면 OpenStreetMap이 막힘). 체크인은 허용되고, 체크인할 때 한 번 더 찾아봐요 |
| 키를 방금 만들었는데 안 됨 | 키 제한이 적용되는 데 최대 5분 걸려요. 5분 뒤 새 의뢰로 다시 시험 |
| 키가 노출된 것 같음 | Credentials에서 키 **Delete** → 6단계로 새 키 → 8단계 다시 |
