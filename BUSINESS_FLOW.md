# OutFitRecommender 업무 흐름

사용자가 **어떤 순서로 앱을 사용하는지**, 화면·테이블·외부 API가 어떻게 연결되는지 설명합니다.

> DB 상세 구조는 [DB_SCHEMA.md](./DB_SCHEMA.md), API는 [API.md](./API.md)를 보세요.

---

## 1. 한눈에 보는 전체 흐름

```mermaid
flowchart LR
  subgraph Setup["① 준비"]
    A0["임시 로그인"]
    A1["옷 등록 (사진 → 로컬 저장)"]
  end

  subgraph Reco["② 추천"]
    B1["대화형 상황 입력<br/>(장소 / 분위기)"]
    B2["날씨 자동 조회"]
    B3["코디 조합 생성"]
    B4["결과 (2세트)"]
  end

  A0 --> A1
  A1 --> B1
  B1 --> B2 --> B3 --> B4
  B4 -->|"다른 조합"| B3
```

**핵심 원칙**
1. 옷장은 **사용자별 개인 데이터** → 로그인(닉네임 임시 로그인) 필수.
2. 옷 등록 시 AI(Claude)는 사진당 **1회만** 호출(사람 수 + 옷별 종류·색·위치·착용 대상). 완전 자동 아님 — **AI 제안 + 사용자 확정(확인 화면)**. 하루 사용량 한도가 있다.
3. 추천 입력은 자유 텍스트보다 **버튼 선택형**(회사/소개팅/운동/여행 등)이 기본.
4. 코디는 **옷장에 실제로 있는 옷**으로만 구성한다.
5. 사진 원본은 PC 로컬 폴더(S3 미구현), DB엔 URL·태그만.

---

## 2. 권장 진행 순서

### Step 0. 로그인
| 순서 | 업무 | 화면 | 테이블 |
|------|------|------|--------|
| 0-1 | 닉네임 임시 로그인 | 로그인 | `users` (없으면 생성) |

### Step 1. 옷 등록
| 순서 | 업무 | 화면 | 테이블 / 외부 |
|------|------|------|---------------|
| 1-1 | 사진 촬영 / 갤러리 선택 (옷만 펼친 사진, 입은 사진 모두 가능) | 옷 등록 | (기기) |
| 1-2 | 서버가 사진을 줄여서 AI 분석 (하루 한도 확인 → 초과 시 429) | 옷 등록 | `ai_usage`, Claude API |
| 1-3 | 사람이 2명 이상이면 **거절**, 옷을 못 찾으면 거절 → "다시 올려 주세요" | 옷 등록 | — |
| 1-4 | 사진은 자르지 않고 원본 저장, 옷 위치(`photo_box`)를 옷마다 기록 (D18) | (백엔드) | 로컬 저장, `clothes` INSERT |
| 1-5 | 확인 화면: 원본 사진의 빨간 표시와 분석 요약 확인 → 고치기/빼기 → 저장 | 옷 등록 | `clothes` UPDATE (confirmed=Y) |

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
| 3-1 | 코디 2세트 표시 (상의+하의 + 신발(있으면) + 아우터(추울 때) 썸네일) | 추천 결과 |
| 3-2 | 옷 벗기·바꿔 입기, "다른 조합 보기" | 추천 결과 |
| 3-3 | 저장해 둔 착용 이미지는 바로 표시, 없으면 자동 생성(옷을 바꾸면 `입혀보기`) (`outfit_image`, Gemini API) | 추천 결과 |
| 3-4 | 만들어 둔 착용 이미지 모아 보기 | 코디 보관함 |

---

## 3. 시퀀스 — 옷 등록

```mermaid
sequenceDiagram
  participant U as 사용자
  participant APP as App
  participant BE as Back
  participant ST as 저장소(로컬)
  participant AI as Claude API

  U->>APP: 사진 촬영 / 선택
  APP->>BE: POST /api/clothes (이미지)
  BE->>BE: 하루 사용량 한도 확인 (초과 → 429)
  BE->>BE: 사진 축소 (긴 변 1024px)
  BE->>AI: 분석 요청 (1회): 사람 수 + 옷별 종류·색·위치
  AI-->>BE: JSON 결과
  alt 사람 2명 이상 / 옷 없음
    BE-->>APP: 422 + 사유 ("다시 올려 주세요")
  else 정상
    BE->>BE: 원본 저장 + 옷별 위치 기록 (여러 벌이면 여러 건)
    BE->>ST: 이미지 저장
    BE-->>APP: [ { id, imageUrl, aiCategory, color, ... } ] (미확정)
    APP->>U: 확인 화면 (옷별 카드)
    U->>APP: 종류·색·계절 확정 / 수정 / 빼기
    APP->>BE: PATCH /api/clothes/{id} (또는 DELETE)
    BE->>BE: clothes 저장 (confirmed = Y)
  end
```

## 4. 시퀀스 — 추천 요청

```mermaid
sequenceDiagram
  participant U as 사용자
  participant APP as App
  participant BE as Back
  participant WX as 날씨 API

  U->>APP: 장소·분위기 버튼 선택
  APP->>BE: POST /api/recommendations { place, mood, lat, lon, gender, character }
  BE->>WX: 현재 위치 날씨
  WX-->>BE: 기온 / 상태
  BE->>BE: 옷장 조회 + 규칙으로 2세트 조합 (저장 코디 우선)
  BE-->>APP: { sets: [ { setNo, items:[ {slot, clothes} ] } ], weather }
  APP->>U: 세트 썸네일 표시
```

---

## 5. 데이터 흐름 요약

| 이벤트 | 쓰는 테이블 | 외부 |
|--------|-------------|------|
| 로그인 (최초) | `users` INSERT | — |
| 옷 등록 | `clothes` INSERT | 로컬 저장, Claude API |
| 옷 태그 수정 | `clothes` UPDATE | — |
| 옷 삭제 | `clothes` DELETE (+ 저장 파일 삭제) | 로컬 저장 |
| 추천 요청 | `recommendation`, `recommendation_item` INSERT | 날씨 API |
| 착용 이미지 | `outfit_image` INSERT | Gemini API |

---

## 6. MVP 구현 범위

항목별 상태는 [PROJECT_GOALS.md](./PROJECT_GOALS.md) 와 [README.md](./README.md) 를 봅니다. 첫 화면의 `입혀보기`에서는 추천 없이 옷을 골라 `입혀보기`로 착용 이미지를 만듭니다(D20·D27). 남은 일은 [docs/작업방식.md](./docs/작업방식.md) §7 을 봅니다.

흐름·화면이 바뀌면 이 문서와 `DB_SCHEMA.md`, `DEV_LOG.md`를 함께 갱신합니다.
