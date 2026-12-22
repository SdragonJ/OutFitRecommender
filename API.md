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
| POST | `/api/recommendations` | 상황·분위기로 코디 1~3세트 추천 |
| GET | `/api/recommendations/{id}` | 지난 추천 결과 조회 |

#### `POST /api/auth/login`

요청: `{ "provider": "kakao", "accessToken": "..." }`
응답: `{ "token": "<jwt>", "user": { "id": 1, "nickname": "..." } }`

#### `POST /api/clothes` (multipart)

요청 파트: `image`(파일), `category`(선택), `color`(선택), `season`(선택)

사진을 AI 로 분석해서 **옷 한 벌마다 한 건**을 만든다 (전부 `confirmed: false`, 앱 확인 화면에서 `PATCH` 로 확정).
- 입은 사진이거나 옷이 여러 벌(상의+하의 등)이면 옷마다 잘라서 각각 저장 → 배열에 여러 건.
- `aiCategory`·`color` 는 AI 제안값으로 미리 채워진다 (`color` 는 앱 색 팔레트 값, 판단 불가면 없음).
- `category`/`color`/`season` 은 옷이 1벌일 때만 반영된다 (`category` 를 보내면 바로 확정).

응답 `201`:
```json
[ { "id": 12, "imageUrl": "http://.../files/ab12.jpg", "color": "NAVY",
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

#### `POST /api/recommendations`

필요 조건: 확정(`confirmed`)된 **상의·하의 각 1벌 이상**. 신발·아우터는 선택 (신발이 없으면 세트에서 빠지고, 아우터는 기온이 낮을 때만 포함). 모자라면 `422` + `message`.

요청: `{ "place": "회사", "mood": "포멀", "lat": 37.5, "lon": 127.0 }`
응답:
```json
{
  "recommendationId": 5,
  "weather": { "temp": 24, "desc": "맑음" },
  "sets": [
    { "setNo": 1, "items": [
      { "slot": "TOP",    "clothes": { "id": 3,  "imageUrl": "..." } },
      { "slot": "BOTTOM", "clothes": { "id": 8,  "imageUrl": "..." } },
      { "slot": "SHOES",  "clothes": { "id": 15, "imageUrl": "..." } }
    ] }
  ]
}
```

---

## B. 외부 API (백엔드가 호출)

| 용도 | 후보 서비스 | 호출 시점 | 키 환경변수 | 상태 |
|------|-------------|-----------|-------------|------|
| 이미지 카테고리 분류 | Google Cloud Vision / AWS Rekognition | 옷 등록 시 1회 | `VISION_API_KEY` | **미정 (별도 논의)** |
| 위치 기반 날씨 | OpenWeather / 기상청 | 추천 요청 시 | `WEATHER_API_KEY` | **미정 (별도 논의)** |
| 소셜 로그인 | 카카오 / 구글 등 | 로그인 시 | provider별 시크릿 | **미정 (1종만)** |
| 이미지 원본 저장 | AWS S3 | 옷 등록·삭제 시 | `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` | 계획 |
| 코디 추천 생성(선택) | LLM (예: Claude Haiku) | 추천 요청 시 | `ANTHROPIC_API_KEY` 등 | **미정 — MVP는 규칙 기반 우선** |

> Vision·날씨·추천 생성 방식은 `PROJECT_GOALS.md` §5에 "별도 논의" 항목으로 열려 있음.
> 각 서비스의 정확한 엔드포인트·요금은 키 발급 시 공식 문서에서 확인하고 이 표를 갱신한다.

---

## C. 비용/호출 정책 (계획)

| 항목 | 방향 |
|------|------|
| Vision API | 등록 시점 **1회만** 호출, 재분류는 사용자 수동 |
| 날씨 API | 추천 요청당 1회, 짧은 시간 내 재요청은 캐시 |
| 이미지 | S3 업로드 시 썸네일 리사이즈 고려 (전송량 절감) |

---

## 관련 문서

- [BUSINESS_FLOW.md](./BUSINESS_FLOW.md) — 업무 흐름
- [DB_SCHEMA.md](./DB_SCHEMA.md) — 테이블
- [STRUCTURE.md](./STRUCTURE.md) — 폴더·아키텍처
