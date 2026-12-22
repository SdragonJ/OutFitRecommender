# OutFitRecommender 개발 기록

작업 내용을 날짜별로 남깁니다. **최신 기록이 위로** 오도록 작성합니다.

---

## 2026.12.21 (문서 갱신 점검 훅)

- `.claude/settings.json` 에 Stop 훅 추가, 스크립트는 `.claude/hooks/check-docs.sh`(순수 bash, jq 불필요).
- 동작: 응답 종료 직전에 `git status` 로 `back/`·`app/` 코드 변경(.md·빌드 산출물·`node_modules`·`uploads`·`package-lock.json` 제외)이 있는데 `DEV_LOG.md` 변경이 없으면 종료를 막고 문서 갱신을 요청. 같은 응답에서 재호출되면(`stop_hook_active`) 통과시켜 무한 루프를 막음.
- 시험: 임시 git 저장소로 6개 시나리오(변경 없음 / 코드만 변경 / 재호출 / 코드+로그 / .md 만 / 한글·공백 파일명) 모두 의도대로 확인. 실제 Claude Code 세션에서의 발화는 새 세션에서 확인 필요.
- `CLAUDE.md` 문서 지도 아래에 훅 설명 추가, `STRUCTURE.md` 폴더 구조에 `.claude/` 반영.

---

## 2026.12.21 (추천에서 신발 선택으로 + 문서 정리)

- `RecommendationService`: 추천 필수 옷을 상의·하의로 완화(D8). 신발이 없으면 세트에서 빼고, 아우터는 기존대로 기온이 낮을 때만 포함. 부족하면 422 메시지는 "상의·하의 각 1벌 이상 확정 필요".
- 문서 갱신(CLAUDE.md 문서 지도 기준): `DB_SCHEMA.md`(`ai_usage`), `BUSINESS_FLOW.md`(옷 등록 흐름·시퀀스), `STRUCTURE.md`(새 클래스·`04_usage.sql`), `FEATURE_SPEC.md`(§2 동작, §4 신발 선택, 결정 D8~D12), `API.md`(추천 조건), `PROJECT_GOALS.md`(§2·§5·§7), `README.md`(현황), `실행.txt`(API 키·local 프로파일·자동 서버 주소).
- 결정 대기(`FEATURE_SPEC` §8): D11 색 조합표 "표에 없음" 점수 통일 + 데님 하의 칸 추가, D12 앱 디자인 개선 방향.
- 다음 작업 순서: A) 실사진 검증 + 분석 결과 필드 확장(두께·격식 등) → B) 날씨(기상청) → C) 추천 점수 엔진 → D) 디자인 → E) 소셜 로그인·설치형 앱 등.

---

## 2026.12.21 (옷 사진 AI 분석 + 사용량 한도)

- **Claude API 연동** (D3): `ClaudeVisionService`(`outfit.vision.provider=claude`, 모델 `claude-haiku-5-5`). 사진 1장당 호출 1회, JSON 스키마 구조화 출력으로 "사람 수 + 옷별 종류·색·위치" 를 받는다. 키가 없거나 provider 가 stub 이면 기존처럼 가짜 분석(`StubVisionService`).
- **사진 전처리** (`ImageProcessor`): 긴 변 1024px 로 줄여서 전송(비용 절감) → AI 가 준 위치로 옷마다 잘라 저장.
- **등록 규칙**: 사람 2명 이상 → 422 거절("한 명만 나온 사진으로 다시"), 옷 없음 → 422, 상의+하의 같이 찍힌 사진 → 옷마다 한 건씩 분리 저장. 저장은 전부 미확정.
- **사용량 한도**: `ai_usage` 테이블(`04_usage.sql`). 사용자별 하루 20회 / 서버 전체 하루 200회(설정값), 넘으면 429. 호출 실패 시 사용량 되돌림. 비용 최종 안전장치는 Anthropic 콘솔의 월 지출 한도.
- `POST /api/clothes` 응답이 **배열**로 바뀜(API.md 반영). `ResponseStatusException` 의 사유를 `message` 로 내려주는 핸들러 추가(그동안 422/404 사유가 앱에 안 보였음).
- 앱: 옷 등록 화면을 "확인 카드" 방식으로 변경(옷별 종류·색·계절 수정, "이 옷 빼기", 한꺼번에 저장). 업로드는 `XMLHttpRequest`(Expo fetch 가 `{uri}` 파일 첨부 미지원). 서버 주소는 Metro 접속 주소에서 자동 감지(`expo-constants`).
- 엔티티 `Clothes.confirmed` 에 `@JdbcTypeCode(SqlTypes.CHAR)` (DB 는 CHAR(1), validate 오류 수정).
- 검증: `gradlew compileJava`, `gradlew test` 통과 / 앱 `tsc --noEmit` 통과. **실제 Claude 호출·실기기 end-to-end 는 미검증** (API 키 필요).
- 알려진 한계: 가려진 안쪽 옷·애매한 경계는 AI 가 틀릴 수 있음(그래서 확인 화면). 세부 종류(subType)·무늬·두께는 아직 저장하지 않음(스키마 확장 필요). HEIC 사진은 미지원. 얼굴로 "본인 확인" 은 하지 않음(사람 수만 판별).

---

## 2026.12.21 (결정 확정 + 백엔드 빌드 + Expo 앱 골격)

- 결정 확정: D3 Claude API 이미지 인식(Haiku 계열), D4 기상청 단기예보, D5 로컬 저장 유지, D7 앱 색 화이트/블랙(사용자 선택, 기본은 기기 설정).
- §5 색 조합 표를 원본 이미지와 대조 검수(8행 일치). 원본은 `docs/reference/`(gitignore, 저작권)에 보관. 맨 아래 가려진 행은 여전히 미기재.
- 백엔드 빌드 확인: JDK 21(Temurin 21.0.13) 설치 후 `gradlew build` → BUILD SUCCESSFUL (Windows `gradlew.bat`, 테스트 통과).
- `app/` 신설 (Expo SDK 58 + TypeScript): 화면 5개 — 로그인 / 옷장 / 옷 등록 / 추천 요청 / 추천 결과. 백엔드 stub 그대로 연동.
  - 화이트/블랙 테마 전환(`src/theme.tsx`), 서버 주소는 로그인 화면에서 입력(실기기는 PC IP).
  - 사용 라이브러리: react-navigation(native-stack), expo-image-picker, @react-native-async-storage/async-storage(사용자 승인 후 추가).
  - 로그인 토큰·서버 주소·테마 선택은 AsyncStorage에 저장 → 앱을 껐다 켜도 유지.
  - `tsc --noEmit`, `expo-doctor` 통과. **실기기 end-to-end(MySQL + Expo Go)는 미검증.**

## 2026.12.15 (기능 정의서 초안 — 방향성)

- `FEATURE_SPEC.md` 신설: 옷 분석(AI 1회 → 사용자 확정) / 날씨 / 규칙 점수 추천 / 가상 피팅(3단계 스파이크) 동작·기술 후보 정의.
- 사용자 제공 셔츠 × 팬츠 컬러 조합 가이드를 §5 색 조합 표(◎/○/△ 점수)로 정리. 가려진 마지막 행은 미기재, 표 검수 필요.
- 결정 표(§8) D1~D7 — 전부 `제안`/`미정`, 확정 전 구현 금지.
- `CLAUDE.md`에 "작업 전 `FEATURE_SPEC.md` 필수" 규칙 추가 (하네스).
- 코드 변경 없음.

## 2026.09.01 (백엔드 골격 + MySQL 스키마 착수)

- `back/` Spring Boot 3.3.5 (Java 21, Gradle) 프로젝트 골격 생성. Gradle Wrapper 8.10.2, Lombok 사용.
- 스타터: `web`, `data-jpa`, `validation`, `actuator` + `mysql-connector-j`(runtime), `h2`(test).
- **MySQL 스키마 SQL** 작성 (`back/db/schema/`):
  - `00_database.sql`(DB 생성), `01_users.sql`, `02_clothes.sql`, `03_recommendation.sql`(recommendation + recommendation_item).
  - `DB_SCHEMA.md` 초안 그대로 반영 — `users` / `clothes` / `recommendation` / `recommendation_item` 4테이블, FK·UNIQUE·인덱스 포함.
  - 적용 스크립트 `back/scripts/setup-mysql.ps1` 작성.
  - JPA 는 `ddl-auto: validate` — 스키마는 SQL 로만 관리.
- 엔티티/리포지토리: `User` / `Clothes` / `Recommendation` / `RecommendationItem` + 각 `JpaRepository`. 카테고리·슬롯은 enum(`Category`, `Season`) 상수.
- 내부 API 골격 (`API.md` 대응):
  - `GET /api/health` — 상태 + DB 커넥션 체크
  - `POST /api/auth/login` — `StubAuthService`(accessToken 을 신원으로, `stub.<id>` 토큰)
  - `GET/POST/PATCH/DELETE /api/clothes` — 업로드→저장→Vision 제안, "AI 제안 + 사용자 확정"(confirmed Y/N)
  - `POST /api/recommendations`, `GET /api/recommendations/{id}` — 규칙 기반 조합(TOP+BOTTOM+SHOES, 15℃ 이하면 OUTER, 최대 3세트)
- **미정 항목은 인터페이스 + stub 으로만** (임의 확정 안 함, CLAUDE.md 원칙):
  - `StorageService` → `LocalStorageService`(로컬 디스크, `/files/**` 정적 서빙). S3 는 미구현.
  - `VisionService` → `StubVisionService`(파일명 힌트 기반, confidence 0.5 고정).
  - `WeatherService` → `StubWeatherService`(월 기준 근사 기온).
  - `AuthService` → `StubAuthService`. 소셜 로그인 종류·JWT 미정.
- 설정: `application.yml` 에 `outfit.storage/vision/weather/auth` provider 값 전부 `stub` 기본. 키·비번은 `application-local.yml`(커밋 금지, `.example` 제공) 또는 환경변수.
- 검증: 이 환경엔 JDK 가 없어 `gradlew build` 미실행 — Windows(+로컬 MySQL)에서 빌드/기동 확인 필요.
- 다음 작업: 소셜 로그인 1종 실제 연동 → S3 연동 → Vision/날씨 벤더 선정 → Expo 앱 화면.

## 2026.08.31 (문서 초안 작성)

- 기획서 `Project List & Plan/outfit_recommender.md`(2026-08-30)를 바탕으로 저장소 문서 세트 초안 작성.
- 작성 문서: `README.md`, `PROJECT_GOALS.md`, `STRUCTURE.md`, `BUSINESS_FLOW.md`, `DB_SCHEMA.md`, `API.md`, `실행.txt`, `CLAUDE.md`, `.gitignore`.
- 포맷·문서 구성은 기존 `C:\Project\Terps` 저장소 규칙 참고.
- 확정 사항 정리: 앱 React Native + Expo(Expo Go QR 데모, 스토어 미배포), 백엔드 Spring Boot + 로컬 MySQL, 옷 사진은 S3(원본)·DB(URL·태그), 로그인 필수.
- DB 스키마 초안: `users` / `clothes` / `recommendation` / `recommendation_item` 4테이블. 카테고리·슬롯은 코드 테이블 없이 앱 상수.
- 포트(예정): Back `:8082`. 앱은 `npx expo start`(Metro `:8081`).
- 미해결(별도 논의): Vision API 선정, 날씨 API 선정, 소셜 로그인 방식, 코디 추천 생성 방식(규칙 vs LLM), S3 버킷 구조.
- 코드 미착수. 다음 작업: 백엔드 골격 + MySQL 스키마(`01_users`~`03_recommendation.sql`) → 소셜 로그인 1종 → 옷 등록.
