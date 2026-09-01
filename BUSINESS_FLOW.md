# OutFitRecommender 업무 흐름

사용자가 **어떤 순서로 앱을 사용하는지**, 화면·테이블·외부 API가 어떻게 연결되는지 설명합니다.

> DB 상세 구조는 [DB_SCHEMA.md](./DB_SCHEMA.md), API는 [API.md](./API.md)를 보세요.

---

## 1. 한눈에 보는 전체 흐름

```mermaid
flowchart LR
  subgraph Setup["① 준비"]
    A0["소셜 로그인"]
    A1["옷 등록 (사진 → S3)"]
  end

  subgraph Reco["② 추천"]
    B1["대화형 상황 입력<br/>(장소 / 분위기)"]
    B2["날씨 자동 조회"]
    B3["코디 조합 생성"]
    B4["결과 (1~3세트)"]
  end

  A0 --> A1
  A1 --> B1
  B1 --> B2 --> B3 --> B4
  B4 -->|"다른 조합"| B3
```

**핵심 원칙**
1. 옷장은 **사용자별 개인 데이터** → 로그인 필수.
2. 옷 등록 시 Vision API는 **1회만** 호출(카테고리 제안). 완전 자동 아님 — **AI 제안 + 사용자 확정**.
3. 추천 입력은 자유 텍스트보다 **버튼 선택형**(회사/소개팅/운동/여행 등)이 기본.
4. 코디는 **옷장에 실제로 있는 옷**으로만 구성한다.
5. 사진 원본은 S3, DB엔 URL·태그만.

---

## 2. 권장 진행 순서

### Step 0. 로그인
| 순서 | 업무 | 화면 | 테이블 |
|------|------|------|--------|
| 0-1 | 소셜 로그인 | 로그인 | `users` (없으면 생성) |

### Step 1. 옷 등록
| 순서 | 업무 | 화면 | 테이블 / 외부 |
|------|------|------|---------------|
| 1-1 | 사진 촬영 / 갤러리 선택 | 옷 등록 | (기기) |
| 1-2 | 원본 업로드 | 옷 등록 | S3 |
| 1-3 | AI 카테고리 제안 | 옷 등록 | Vision API |
| 1-4 | 사용자 확정 + 색상/계절 태그(선택) | 옷 등록 | `clothes` INSERT |

### Step 2. 추천 요청 (대화형)
| 순서 | 업무 | 화면 | 테이블 / 외부 |
|------|------|------|---------------|
| 2-1 | "오늘 어디 가세요?" (회사/소개팅/운동/여행/기타) | 추천 요청 | — |
| 2-2 | "분위기는요?" (캐주얼/포멀/편하게 …) | 추천 요청 | — |
| 2-3 | 위치 기반 날씨 자동 조회 | 추천 요청 | 날씨 API |
| 2-4 | 조합 생성 | (백엔드) | `clothes` 조회 → `recommendation`, `recommendation_item` INSERT |

### Step 3. 추천 결과
| 순서 | 업무 | 화면 |
|------|------|------|
| 3-1 | 코디 1~3세트 표시 (상의+하의+아우터+신발 썸네일) | 추천 결과 |
| 3-2 | "다른 조합 보기" | 추천 결과 (다음 세트) |
| 3-3 | (선택) "가상 피팅 미리보기" | MVP 이후 |

---

## 3. 시퀀스 — 옷 등록

```mermaid
sequenceDiagram
  participant U as 사용자
  participant APP as App
  participant BE as Back
  participant S3 as S3
  participant VIS as Vision API

  U->>APP: 사진 촬영
  APP->>BE: POST /api/clothes (이미지)
  BE->>S3: 원본 업로드
  BE->>VIS: 카테고리 분류 요청 (1회)
  VIS-->>BE: 카테고리 + 확신도
  BE-->>APP: { imageUrl, aiCategory, aiConfidence }
  APP->>U: "상의로 보여요" 제안
  U->>APP: 확정 / 수정
  APP->>BE: PATCH /api/clothes/{id} (확정 카테고리·태그)
  BE->>BE: clothes 저장 (confirmed = Y)
```

## 4. 시퀀스 — 추천 요청

```mermaid
sequenceDiagram
  participant U as 사용자
  participant APP as App
  participant BE as Back
  participant WX as 날씨 API

  U->>APP: 장소·분위기 버튼 선택
  APP->>BE: POST /api/recommendations { place, mood, lat, lon }
  BE->>WX: 현재 위치 날씨
  WX-->>BE: 기온 / 상태
  BE->>BE: 옷장 조회 + 규칙으로 1~3세트 조합
  BE-->>APP: { sets: [ { setNo, items:[ {slot, clothes} ] } ], weather }
  APP->>U: 세트 썸네일 표시
```

---

## 5. 데이터 흐름 요약

| 이벤트 | 쓰는 테이블 | 외부 |
|--------|-------------|------|
| 로그인 (최초) | `users` INSERT | 소셜 로그인 |
| 옷 등록 | `clothes` INSERT | S3, Vision API |
| 옷 태그 수정 | `clothes` UPDATE | — |
| 옷 삭제 | `clothes` DELETE (+ S3 객체 삭제) | S3 |
| 추천 요청 | `recommendation`, `recommendation_item` INSERT | 날씨 API |

---

## 6. MVP 구현 범위

| 영역 | 상태 |
|------|------|
| 소셜 로그인 | 🟡 백엔드 stub (`POST /api/auth/login`) |
| 옷장 목록 / 카테고리 탭 | 🟡 백엔드만 (`GET /api/clothes?category=`) |
| 옷 등록 (S3 + Vision 제안 + 확정) | 🟡 백엔드만 — 저장 local, Vision stub, confirmed Y/N |
| 대화형 추천 입력 | ❌ (앱 미착수) |
| 날씨 자동 조회 | 🟡 stub (`StubWeatherService`, 월 기준 근사) |
| 코디 조합 로직 (1~3세트) | 🟡 규칙 기반 골격 (TOP+BOTTOM+SHOES, 15℃↓ OUTER) |
| 추천 결과 화면 | ❌ (앱 미착수) |
| 가상 피팅 | ❌ (MVP 이후) |

흐름·화면이 바뀌면 이 문서와 `DB_SCHEMA.md`, `DEV_LOG.md`를 함께 갱신합니다.
