# OutFitRecommender API

**내부 API**(백엔드가 앱에 제공)와 **외부 API**(백엔드가 호출) 두 가지를 정리합니다.

> 엔드포인트가 바뀌면 이 파일과 [DEV_LOG.md](./DEV_LOG.md)를 함께 갱신합니다.
> 초안 상태 — 경로·요청/응답 형태는 구현 시 조정될 수 있음.

---

## A. 내부 API

### 공통

| 항목 | 값 |
|------|-----|
| Base URL | `http://<PC 로컬 IP>:8082` (실기기 Expo Go는 `localhost` 불가) |
| Content-Type | `application/json` (이미지 업로드는 `multipart/form-data`) |
| 인증 | 로그인 후 `Authorization: Bearer <token>` — 방식 미정(JWT 가정) |

### 엔드포인트

| Method | Path | 설명 |
|--------|------|------|
| GET | `/api/health` | 서버·DB 상태 |
| POST | `/api/auth/login` | 소셜 로그인 → 토큰 발급 |
| GET | `/api/clothes?category=TOP` | 옷장 목록 (카테고리 필터 선택) |
| POST | `/api/clothes` | 옷 사진 업로드 → AI 분석(Claude) → 옷별로 저장(미확정). 한 사진에 여러 벌이면 배열로 응답 |
| PATCH | `/api/clothes/{id}` | 카테고리 확정 / 색상·계절 태그 수정 |
| DELETE | `/api/clothes/{id}` | 옷 삭제 (S3 객체도 삭제) |
| POST | `/api/recommendations` | 상황·분위기로 코디 1~2세트 추천 |
| GET | `/api/recommendations/{id}` | 지난 추천 결과 조회 |
| POST | `/api/recommendations/image?clothesIds=&character=&cachedOnly=&hair=` | 옷 조합의 착용 이미지 |
| GET | `/api/recommendations/saved?character=` | 코디 보관함 |
| POST | `/api/recommendations/saved/delete` | 보관함 선택 삭제(본문: 이미지 주소 목록) |
| GET | `/api/recommendations/home-image?character=` | 최근 착용 이미지 |
| GET | `/api/likes?character=` | 좋아요한 조합(옷 id 목록). 삭제한 옷이 있는 조합은 제외 |
| PUT | `/api/likes?clothesIds=&character=&liked=` | 좋아요 저장·취소 |
| POST | `/api/clothes/{id}/garment` | 옷 SVG 그림 |
| GET | `/api/memos?clothesIds=&character=` | 코디 메시지 → `{message}` |
| PUT | `/api/memos?clothesIds=&character=` | 코디 메시지 저장(본문 `{message}`, 100자, 빈 값이면 삭제) |
| POST | `/api/clothes/{id}/product` | 옷 하나만 담은 상품 이미지 생성(비용 발생) → `{cutoutUrl}` |
| DELETE | `/api/clothes/{id}/product` | 상품 이미지를 버리고 원본 사진 사용 |
| GET | `/api/characters/{A~D}?hair=` | 계절에 맞는 캐릭터 그림 (인증 없음). `hair` 는 `black_long_wave` 처럼 색_길이_모양, 빈 값이면 기본 |
| GET | `/api/characters/{A\|C}/hair?hair=&season=` | 착용 이미지 위에 겹치는 머리 PNG (인증 없음, 없으면 `404`) |
| GET·PUT | `/api/memos?clothesIds=&character=` | 코디 메시지 조회·저장(100자, `{ "message" }`, 빈 값이면 삭제) |
| POST | `/api/recommendations/saved/delete` | 보관함에서 선택 삭제 |
| POST·DELETE | `/api/clothes/{id}/product` | 옷 상품 사진 만들기·지우기 |

#### `POST /api/auth/login`

요청: `{ "provider": "kakao", "accessToken": "..." }` (지금은 임시 로그인 stub)
응답: `{ "token": "<jwt>", "user": { "id": 1, "nickname": "..." } }`

#### `POST /api/clothes` (multipart)

요청 파트: `image`(파일), `category`(선택), `color`(선택), `season`(선택)

사진을 AI 로 분석해서 **옷 한 벌마다 한 건**을 만든다 (전부 `confirmed: false`, 앱 확인 화면에서 `PATCH` 로 확정).
- 입은 사진이거나 옷이 여러 벌(상의+하의 등)이면 옷마다 잘라서 각각 저장 → 배열에 여러 건.
- `aiCategory`·`color` 는 AI 제안값으로 미리 채워진다 (`color` 는 앱 색 팔레트 값, 판단 불가면 없음).
- `cutoutUrl` 은 배경을 지운 투명 PNG. 배경 제거를 못 했으면(모델 없음/신뢰 못 할 결과/신발 등) 필드가 없다 → 앱은 `imageUrl` 사용.
- 옷마다 `subType`, `pattern`(SOLID/STRIPE/CHECK/PRINT), `warmth`(1~5), `formality`(1~5)도 AI 제안값으로 담긴다. `PATCH /api/clothes/{id}` 로 고칠 수 있다(범위 밖이면 400).
- `category`/`color`/`season` 은 옷이 1벌일 때만 반영된다 (`category` 를 보내면 바로 확정).

응답 `201`:
```json
[ { "id": 12, "imageUrl": "http://.../files/ab12.jpg", "cutoutUrl": "http://.../files/ab12c.png", "color": "NAVY",
    "aiCategory": "TOP", "aiConfidence": 0.93, "confirmed": false },
  { "id": 13, "imageUrl": "http://.../files/cd34.jpg", "color": "BLACK",
    "aiCategory": "BOTTOM", "aiConfidence": 0.88, "confirmed": false } ]
```

실패 응답은 모두 `{ "error": "...", "message": "사용자에게 보여줄 문장" }` 형태:

| 상태 | 언제 |
|---|---|
| 400 | 이미지를 읽을 수 없음 (JPG/PNG 아님 등) |
| 422 | 사람이 2명 이상 나온 사진 / 사진에서 옷을 못 찾음 |
| 429 | 하루 분석 한도 초과 (사용자별 `daily-limit-per-user`, 서버 전체 `daily-limit-total`) |
| 502 / 503 | AI 서비스 호출 실패 / AI 키 미설정 |

#### `POST /api/clothes/{id}/garment`

캐릭터에 입힐 옷 그림. 저장된 것이 있으면 바로, 없으면 AI 로 그려서 저장한다(10초 안팎, 하루 분석 한도에서 1회 차감).

응답 `200`: `{ "garmentSvg": "<g ...>...</g>" }` (600x1060 좌표의 SVG 조각, 바깥 `<svg>` 없음)
오류: `403` 남의 옷, `404` 없음, `422` 종류 미확정, `429` 하루 한도, `502` 생성 실패, `503` `vision.provider` 가 claude 아님.
추천 응답의 `clothes` 에도 `garmentSvg` 가 담긴다(아직 안 그렸으면 `null`).

> 추천 요청의 `prefs`(선택): `{ "pattern": "ANY|ONE|SOLID", "jeans": "MORE|NORMAL|LESS", "colors": ["CREAM"] }`. 없으면 `ONE`·`NORMAL`·빈 목록.

> `GET /api/characters/{A|B|C|D}` → 기본 캐릭터 JPEG(인증 없음). `GET /api/recommendations/home-image?character=A` → `{ "imageUrl": "" 또는 최근 착용 이미지 }`.

> `POST /api/recommendations/image?clothesIds=1,2&character=A&cachedOnly=false` → `{ "imageUrl": "..." }`. `cachedOnly=true` 면 새로 만들지 않고, 저장분이 없으면 `""`. 성별이 안 맞는 옷이 있으면 `400`.
>
> `GET /api/recommendations/saved?character=A` → `[ { "imageUrl", "createdAt": "2026.12.30", "season": "winter"|null, "clothesIds": [1,2] } ]` (최신순).
>
> `POST /api/recommendations/{id}/image?setNo=1&character=A|B|C|D` → `{ "imageUrl": "..." }`. 처음에는 생성(20초 안팎), 이후 저장본. 키 없음 `503`, 한도 `429`, 생성 실패 `502`. 옷 사진이 Google 로 전송된다.

> 옷 목록·등록 응답의 `box`는 사진 속 옷 위치 `[x1,y1,x2,y2]`(0~1 비율). 같은 사진의 옷들은 `imageUrl` 이 같다. `cutoutUrl` 은 새 등록에서는 비어 있다.

> 옷 목록·등록 응답에는 그려 둔 옷이 있으면 `garmentSvg` 가 포함된다.

> "다른 조합 보기"는 `seen`(이미 본 `recommendationId` 배열)을 함께 보낸다. 그 상의+하의 조합은 빠지고, 남은 조합이 없으면 `422`.

> 추천 요청의 `gender`(`MALE`/`FEMALE`, 선택)는 맞는 옷과 공용 옷만 쓰게 하고, `character`(A~D, 선택)는 착용 이미지를 만들어 둔 조합을 우선한다. 옷 응답·`PATCH` 에는 `target`(`MALE`/`FEMALE`/`UNISEX`)이 있다.

> 추천 요청의 `lat`·`lon` 은 선택(없으면 서울). 응답 `weather.desc` 예: `흐림, -2~8℃, 체감 7℃`. 날씨 조회에 실패하면 `weather` 가 `null`.

#### `POST /api/recommendations`

필요 조건: 확정(`confirmed`)된 **상의·하의 각 1벌 이상**. 신발·아우터는 선택 (신발이 없으면 세트에서 빠지고, 아우터는 기온이 낮을 때만 포함). 모자라면 `422` + `message`.

요청: `{ "place": "회사", "mood": "포멀", "lat": 37.5, "lon": 127.0 }` (`style`: 선택, `PURE`·`MATURE`·`CUTE`·`NEAT`)
응답:
```json
{
  "recommendationId": 5,
  "weather": { "temp": 24, "desc": "맑음" },
  "sets": [
    { "setNo": 1, "items": [
      { "slot": "TOP",    "clothes": { "id": 3,  "imageUrl": "...", "cutoutUrl": "..." } },
      { "slot": "BOTTOM", "clothes": { "id": 8,  "imageUrl": "..." } },
      { "slot": "SHOES",  "clothes": { "id": 15, "imageUrl": "..." } }
    ] }
  ]
}
```

---

## B. 외부 API (백엔드가 호출)

| 용도 | 서비스 | 호출 시점 |
|------|--------|-----------|
| 옷 사진 분석 | Claude `claude-haiku-5-5` | 옷 등록 시 1회 |
| 옷 SVG 그림 | Claude `claude-sonnet-5-6` | 옷마다 처음 1회 |
| 착용 이미지 | Gemini `gemini-nano-banana-3` | 추천 결과 자동·`입혀보기` 버튼 (저장분이 없을 때) |
| 날씨 | 기상청 API 허브 단기예보 | 추천 요청 시 (30분 캐시) |

키는 `application-local.yml` 에만 둔다. S3·소셜 로그인은 사용하지 않는다(로컬 저장, 임시 로그인).

---

## C. 비용/호출 정책

- 하루 한도: 사용자 100, 전체 200 (분석·옷 그림·착용 이미지 합산)
- 착용 이미지는 저장해 재사용한다. 자세한 방식은 [docs/작업방식.md](./docs/작업방식.md)

---

## 관련 문서

- [BUSINESS_FLOW.md](./BUSINESS_FLOW.md) — 업무 흐름
- [DB_SCHEMA.md](./DB_SCHEMA.md) — 테이블
- [STRUCTURE.md](./STRUCTURE.md) — 폴더·아키텍처
