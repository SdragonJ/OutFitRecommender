# OutFitRecommender — 프로젝트 구조

아키텍처·폴더 구조를 관리하는 문서입니다.
구조가 바뀌면 이 파일과 [DEV_LOG.md](./DEV_LOG.md)를 함께 갱신합니다.

설명·실행·현황은 [README.md](./README.md), DB는 [DB_SCHEMA.md](./DB_SCHEMA.md), API는 [API.md](./API.md)를 보세요.

---

## 1. 목표 아키텍처 (전체 그림)

```mermaid
flowchart LR
  subgraph Device["스마트폰"]
    APP["App<br/>React Native + Expo"]
  end

  subgraph Local["로컬 PC / 서버"]
    B["Back<br/>Spring Boot (Java 21)<br/>:8082"]
    DB[("MySQL 8<br/>localhost:3306<br/>DB: outfit")]
  end

  subgraph Ext["외부"]
    S3[("S3<br/>옷 사진 원본")]
    VIS["Vision API<br/>(카테고리 분류)"]
    WX["날씨 API"]
    LOGIN["소셜 로그인"]
  end

  APP -->|"HTTP API"| B
  B -->|"JPA / JDBC"| DB
  B --> S3
  B --> VIS
  B --> WX
  APP --> LOGIN
  B --> LOGIN
```

- 앱은 DB에 직접 붙지 않는다. **Back만** MySQL·S3·외부 API에 연결한다.
- 옷 사진 **원본은 S3**, DB에는 **URL·메타데이터**만 저장한다.
- 백엔드는 기획상 프로젝트 1과 공용 예정이나, 이 저장소에서는 **독립 모듈**로 둔다.

| 계층 | 역할 | 위치 |
|------|------|------|
| App | 화면 / 카메라 / 대화형 입력 | `app/` |
| Back | API / 추천 로직 / 외부 연동 | `back/` |
| DB | 계정·옷·추천 이력 | 로컬 MySQL `outfit` |

---

## 2. 앱 화면 구성

```mermaid
flowchart LR
  L["⓪ 로그인"] --> C["① 옷장"]
  C --> A["② 옷 등록"]
  A --> C
  C --> R["③ 추천 요청 (대화형)"]
  R --> RR["④ 추천 결과"]
  RR --> R
```

| 화면 | 파일(계획) | 핵심 |
|------|-----------|------|
| ⓪ 로그인 | `screens/LoginScreen` | 소셜 로그인 1종 |
| ① 옷장 | `screens/ClosetScreen` | 카테고리 탭 + 그리드 |
| ② 옷 등록 | `screens/ClothesAddScreen` | 카메라/갤러리 → 업로드 → AI 제안 + 확정 |
| ③ 추천 요청 | `screens/RecommendChatScreen` | 버튼 선택형 질문 + 날씨 자동 |
| ④ 추천 결과 | `screens/RecommendResultScreen` | 세트 1~3개 썸네일 + "다른 조합" |

---

## 3. 폴더 구조 (계획)

```
OutFitRecommender/                  ← 프로젝트 루트 (C:\Project\OutFitRecommender)
├── README.md                       ← 설명·실행·현황
├── PROJECT_GOALS.md                ← 목표·범위
├── STRUCTURE.md                    ← 이 문서 (아키텍처·폴더)
├── BUSINESS_FLOW.md                ← 업무 흐름
├── DB_SCHEMA.md                    ← DB 테이블 구조 (스키마 변경 시 갱신)
├── API.md                          ← 내부 API + 외부 API
├── DEV_LOG.md                      ← 날짜별 작업 기록
├── 실행.txt                        ← 실행 방법 요약
├── CLAUDE.md                       ← AI 에이전트용 안내
├── .gitignore
├── app/                            ← React Native + Expo 앱
│   ├── package.json
│   ├── app.json                    ← Expo 설정
│   └── src/
│       ├── screens/                ← Login, Closet, ClothesAdd, RecommendChat, RecommendResult
│       ├── components/             ← ClothesCard, CategoryTab, ChoiceButton
│       ├── navigation/             ← 스택 네비게이터
│       ├── api/                    ← Back 호출 (axios/fetch 래퍼)
│       └── types/
└── back/                           ← Spring Boot (Gradle) 백엔드
    ├── build.gradle
    ├── db/
    │   ├── schema/                 ← SQL 스키마 스크립트
    │   │   ├── 01_users.sql
    │   │   ├── 02_clothes.sql
    │   │   └── 03_recommendation.sql
    │   └── mysql.local.env         ← 로컬 DB 접속 정보 (gitignore)
    ├── scripts/
    │   └── setup-mysql.ps1         ← DB·스키마 적용
    └── src/main/
        ├── java/com/outfit/
        │   ├── OutfitApplication.java
        │   ├── config/             ← CORS, S3, 외부 API, 인증 필터
        │   ├── controller/         ← Auth, Clothes, Recommendation
        │   ├── domain/             ← 엔티티
        │   ├── repository/
        │   └── service/            ← ClothesService, RecommendationService, VisionService, WeatherService
        └── resources/
            ├── application.yml
            └── application-local.yml   ← DB·S3·외부 키 (gitignore)
```

---

## 4. 설정 원칙 (로컬 기준)

- App → Back 호출: `http://<PC 로컬 IP>:8082` (실기기 Expo Go는 `localhost` 안 됨 — 같은 Wi-Fi의 PC IP 사용)
- Back DB: `localhost:3306` / database `outfit`
- 민감 정보(DB 비번, S3 키, Vision/날씨 키, 소셜 로그인 시크릿)는 `application-local.yml` / `mysql.local.env`에만. **커밋 금지**
- 옷 사진 원본은 S3에만, DB엔 URL만
