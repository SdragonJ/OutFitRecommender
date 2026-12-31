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
    S3[("S3 (미구현)<br/>지금은 PC 로컬 폴더")]
    VIS["Claude API<br/>(옷 분석·옷 그림)"]
    IMG["Gemini API<br/>(착용 이미지)"]
    WX["날씨 API"]
  end

  APP -->|"HTTP API"| B
  B -->|"JPA / JDBC"| DB
  B --> S3
  B --> VIS
  B --> IMG
  B --> WX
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
  L["⓪ 로그인"] --> H["첫 화면"]
  H --> C["① 옷장"]
  H --> A
  H --> R
  H --> S["설정 · 내 취향"]
  H --> T["입혀보기"]
  H --> V["코디 보관함"]
  H --> F["선호 코디 추천"]
  C --> E["옷 수정"]
  C --> A["② 옷 등록"]
  A --> C
  C --> R["③ 추천 요청 (대화형)"]
  R --> RR["④ 추천 결과"]
  RR --> R
```

| 화면 | 파일 | 핵심 |
|------|-----------|------|
| ⓪ 로그인 | `screens/LoginScreen` | 닉네임 임시 로그인 |
| 첫 화면 | `screens/HomeScreen` | 최근 착용 모습 + 오늘의 추천·선호 추천·입혀보기·옷장(옷 등록)·보관함 |
| 코디 보관함 | `screens/SavedOutfitsScreen` | 만들어 둔 착용 이미지 모아 보기 |
| 입혀보기 | `screens/TryOnScreen` | 아우터·상의·하의·신발 칸에서 옷을 골라 `입혀보기`로 착용 이미지 생성, 좋아요 |
| 선호 코디 추천 | `screens/FavoriteScreen` | 좋아요한 조합 중 하나를 보여 주기 |
| 설정 · 내 취향 | `screens/SettingsScreen`, `PreferenceScreen` | 색 설정, 추천 선호 |
| 옷 수정 | `screens/ClothesEditScreen` | 저장한 옷 값 고치기 |
| ① 옷장 | `screens/ClosetScreen` | 카테고리 탭 + 그리드 |
| ② 옷 등록 | `screens/ClothesAddScreen` | 카메라/갤러리 → 업로드 → AI 분석 → 옷별 확인 카드(수정·빼기) → 저장 |
| ③ 추천 요청 | `screens/RecommendChatScreen` | 버튼 선택형 질문 + 날씨 자동 |
| ④ 추천 결과 | `screens/RecommendResultScreen` | 캐릭터 선택 + 세트 2개 + 옷 벗기·바꾸기 + 착용 이미지 자동 생성(옷을 바꾸면 `입혀보기`) + 좋아요 + "다른 조합" |

---

## 3. 폴더 구조

```
OutFitRecommender/                  ← 프로젝트 루트 (C:\Project\OutFitRecommender)
├── README.md                       ← 설명·실행·현황
├── PROJECT_GOALS.md                ← 목표·범위
├── STRUCTURE.md                    ← 이 문서 (아키텍처·폴더)
├── BUSINESS_FLOW.md                ← 업무 흐름
├── DB_SCHEMA.md                    ← DB 테이블 구조 (스키마 변경 시 갱신)
├── API.md                          ← 내부 API + 외부 API
├── DEV_LOG.md                      ← 날짜별 작업 기록
├── FEATURE_SPEC.md                 ← 기능 정의·결정 표
├── docs/                           ← 작업방식, 착용방식, 시연
├── 실행.txt                        ← 실행 방법 요약
├── CLAUDE.md                       ← AI 에이전트용 안내
├── .claude/                        ← Claude Code 프로젝트 설정
│   ├── settings.json               ← Stop 훅 등록 (문서 갱신 점검)
│   └── hooks/check-docs.sh         ← 코드는 바뀌었는데 DEV_LOG.md 가 안 바뀌면 종료를 막고 알림
├── .gitignore
├── app/                            ← React Native + Expo 앱
│   ├── package.json
│   ├── app.json                    ← Expo 설정
│   └── src/
│       ├── screens/                ← Login, Home, Settings, Closet, ClothesAdd, RecommendChat, RecommendResult, Preference, ClothesEdit, TryOn, SavedOutfits, Favorite, Today
│       ├── components/             ← ClothesCard, CategoryTab, ChoiceButton, GarmentThumb(옷 미리보기), CharacterPicker(스타일·남녀 선택), ClothesFields(옷 정보 입력), PhotoWithBoxes(원본 사진+빨간 표시), OutfitPicker(옷 고르기), HeartButton(좋아요), MemoButton(메시지), LookOverlay(옷 목록), LookImage(착용 이미지·머리 겹치기)
│       ├── character.ts            ← 캐릭터(A~D) 선택 저장(AsyncStorage)
│       ├── webSupport.ts       ← 웹 브라우저용 보완(알림창)
│       ├── character.ts            ← 캐릭터·머리 설정
│       ├── navigation/             ← 스택 네비게이터
│       ├── api/client.ts          ← Back 호출
│       ├── auth.tsx · theme.tsx · prefs.ts · location.ts
│   (app/scripts/start.js      ← npm start 실행 스크립트)
│       └── types.ts
└── back/                           ← Spring Boot 3.3.5 (Gradle) 백엔드
    ├── build.gradle · settings.gradle
    ├── gradlew · gradle/wrapper/   ← Gradle Wrapper 8.10.2
    ├── db/
    │   └── schema/                 ← SQL 스키마 스크립트
    │       ├── 00_database.sql     ← DB 생성
    │       ├── 01_users.sql
    │       ├── 02_clothes.sql
    │       ├── 03_recommendation.sql   ← recommendation + recommendation_item
    │       ├── 04_usage.sql        ← ai_usage (AI 하루 사용량)
    │       └── 05~12_*.sql         ← 배경 제거·옷 그림·속성·사진 위치·착용 이미지·착용 대상·좋아요·메시지
    ├── scripts/
    │   └── setup-mysql.ps1         ← DB·스키마 적용 (PowerShell)
    └── src/main/
        ├── java/com/outfit/
        │   ├── OutfitApplication.java
        │   ├── config/             ← OutfitProperties, WebConfig(CORS), StaticFilesConfig(/files/**)
        │   ├── controller/         ← Health, Auth, Clothes, Recommendation, Like, Memo, Character, GlobalExceptionHandler
        │   ├── domain/             ← User, Clothes, Recommendation, RecommendationItem + Category/Season/Pattern/Target enum
        │   ├── dto/                ← AuthDtos, ClothesDtos, RecommendationDtos
        │   ├── repository/         ← User/Clothes/Recommendation/RecommendationItem Repository
        │   └── service/            ← ClothesService, RecommendationService,
        │                              ImageProcessor(사진 축소·자르기), BackgroundRemover(배경 제거, ONNX), GarmentService(옷 SVG 생성), SvgSanitizer, AiUsageService(AI 하루 한도),
        │                              StorageService→LocalStorageService,
        │                              VisionService→ClaudeVisionService(claude) / StubVisionService(stub),
        │                              WeatherService→KmaWeatherService(KmaGrid) / StubWeatherService, AuthService→StubAuthService,
        │                              OutfitScorer·ScoringRules(추천 점수), OutfitImageService, CharacterAssets(캐릭터 그림·지시문, 계절), ImageGenerator→GeminiImageGenerator, PhotoBox
        └── resources/
            ├── application.yml
            ├── application-local.yml.example   ← DB·AI 키 등 템플릿 (실제 application-local.yml 은 gitignore)
            ├── application-local.yml           ← (로컬 전용) DB 비번 + API 키
            ├── characters/                     ← 기본 캐릭터 A~D.jpg + season/(계절) · hair/(머리별) · bun/(머리 묶은 바탕) · layer/(겹치는 머리)
            └── prompts/                        ← 캐릭터별 착용 지시문
```

> 외부 연동은 `xxxService` 인터페이스 뒤에 두고 `application.yml` 의 `outfit.*` 설정으로 바꾼다. S3 와 소셜 로그인은 미구현.
> 벤더가 정해지면 `application.yml` 의 `outfit.*.provider` 값을 바꾸고 실제 구현체를 추가한다.

---

## 4. 설정 원칙 (로컬 기준)

- App → Back 호출: `http://<PC 로컬 IP>:8082` (실기기 Expo Go는 `localhost` 안 됨 — 같은 Wi-Fi의 PC IP 사용)
- Back DB: `localhost:3306` / database `outfit`
- 민감 정보(DB 비번, S3 키, Vision/날씨 키, 소셜 로그인 시크릿)는 `application-local.yml` / `mysql.local.env`에만. **커밋 금지**
- 옷 사진 원본은 저장소(지금은 로컬 폴더)에만, DB엔 URL만
