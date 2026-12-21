# CLAUDE.md

이 저장소(OutFitRecommender)에서 작업하는 Claude(Claude Code 등)를 위한 안내입니다.
사람용 설명은 각 문서를 참고하세요.

## 프로젝트 한 줄 요약

내 옷을 사진으로 등록해두고, 대화형으로 상황을 입력하면 옷장 안의 옷으로 코디를 추천하는 앱.
`app`(React Native + Expo) + `back`(Spring Boot, Java 21, Gradle) + 로컬 MySQL(`outfit`).
옷 사진 원본은 S3, DB엔 URL·태그. 목표·범위는 [PROJECT_GOALS.md](./PROJECT_GOALS.md) 참고.

## 작업 전 필수 — 기능 정의서

**기능을 구현하기 전에 반드시 [FEATURE_SPEC.md](./FEATURE_SPEC.md)를 읽고 따릅니다.**
- 동작 방식, 기술 선택, 개발 단계(§9)와 완료 조건이 정해져 있습니다. 단계를 건너뛰지 않습니다.
- 결정 표(§8)에서 `제안`/`미정`인 항목은 확정된 것으로 취급하지 않습니다.
- 문서에 없는 기능·라이브러리·외부 서비스는 구현 전에 사용자에게 먼저 제안합니다.

## 문서 지도 — 어떤 변경이면 어떤 문서를 갱신하는지

| 변경 종류 | 갱신할 문서 |
|---|---|
| **모든 의미 있는 작업** | `DEV_LOG.md` (예외 없음, 최신 항목이 맨 위) |
| 기능 동작·기술 선택·결정(§8) 변경 | `FEATURE_SPEC.md` |
| API 엔드포인트 추가/변경 | `API.md` |
| DB 테이블/컬럼 추가/변경 | `DB_SCHEMA.md` + `back/db/schema/*.sql` (ER·목록·상세 표까지) |
| 업무 순서·화면 흐름 변경 | `BUSINESS_FLOW.md` |
| 폴더/아키텍처 구조 변경 | `STRUCTURE.md` |
| MVP 항목 완료/범위 변경 | `PROJECT_GOALS.md` (§2 표 + §7 변경 이력) |
| 전체 현황·실행 방법 변경 | `README.md`, 필요시 `실행.txt` |

## DEV_LOG.md 작성 규칙

- **최신 항목이 항상 맨 위** (`---` 아래 첫 블록)
- 형식: `## YYYY.MM.DD (짧은 제목)` + 개조식 불릿
- 파일명/코드/경로는 백틱으로 감싸기
- 오타·포맷만 바꾼 변경은 기록하지 않음 — 기능/구조/스키마 단위만

## 공통 원칙

- 기존 포맷(표 구성, 체크박스 `[x]`/`[ ]`, 상태 아이콘 ✅/❌, mermaid 문법)을 그대로 따른다
- 날짜 형식은 `YYYY.MM.DD`
- 민감 정보(DB 비번, S3·Vision·날씨 키, 소셜 로그인 시크릿)는 `application-local.yml` / `mysql.local.env`에만. **커밋 금지**
- 카테고리 분류는 **완전 자동이 아니라 "AI 제안 + 사용자 확정"**
- Vision·날씨·추천 생성 방식은 아직 미정 (`PROJECT_GOALS.md` §5) — 임의로 확정하지 말 것
