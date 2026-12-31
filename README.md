# OutFitRecommender

내 옷을 사진으로 등록해두면, **오늘 어디 가는지·분위기·날씨**를 대화형으로 물어본 뒤
옷장 안의 옷으로 **코디를 추천**해주는 앱입니다.

기획 원본: `Project List & Plan/outfit_recommender.md` (2026-08-30)

> 이 문서는 프로젝트 설명·실행·현황을 담습니다.
> - 목표·범위: [PROJECT_GOALS.md](./PROJECT_GOALS.md)
> - 아키텍처·폴더: [STRUCTURE.md](./STRUCTURE.md)
> - 업무 흐름: [BUSINESS_FLOW.md](./BUSINESS_FLOW.md)
> - DB 스키마: [DB_SCHEMA.md](./DB_SCHEMA.md) ← 스키마 변경 시 갱신
> - 사용 API: [API.md](./API.md)
> - 작업 기록: [DEV_LOG.md](./DEV_LOG.md)
> - 실행 방법(복붙용): [실행.txt](./실행.txt)
> - AI 에이전트용 안내: [CLAUDE.md](./CLAUDE.md)

> 로컬 경로: `C:\Project\OutFitRecommender` · GitHub: `origin` 연결됨

---

## 1. 현재 상태 (2026.12.31)

| 항목 | 상태 | 비고 |
|------|------|------|
| 백엔드 + 로컬 MySQL | ✅ | Spring Boot 3.3.5 / Java 21 |
| 옷 등록·옷장·수정 | ✅ | AI 분석. 착용 대상(남/여/공용) 추가분은 확인 전 |
| 캐릭터 4종·계절 배경 | 🟡 | 실사풍/2D풍 × 남/여. 여자는 머리 8종 선택·겹치기(확인 전) |
| 착용 이미지 | 🟡 | 추천 결과는 자동 생성, 입혀보기는 버튼. 저장해 재사용. 좋아요·선호 코디 추천 추가(확인 전) |
| 코디 추천·보관함 | 🟡 | 2세트, 저장 코디 우선, 코디 보관함 |
| 웹 브라우저 | 🟡 | 로그인 화면까지 확인 |
| 날씨 | ✅ | 기상청 API 허브 단기예보 (키가 없으면 가짜 값) |
| 로그인 | — | 임시 로그인 |
| 이미지 저장 | 🟡 | PC 로컬 폴더 (S3 미구현) |

✅ 동작 확인 · 🟡 구현했고 일부 확인 전. 동작 방식은 [docs/작업방식.md](./docs/작업방식.md)

---

## 2. 한 줄 목표

**옷 등록 → 상황 입력 → 캐릭터가 입은 코디 추천** 이 한 번에 도는 **Expo Go 데모 앱**.

---

## 3. 기술 스택 (기획 확정)

| 영역 | 선택 |
|------|------|
| 앱 | React Native + Expo (Expo Go QR 데모, 앱스토어 미배포) |
| 백엔드 | Spring Boot (프로젝트 1과 공용 예정, 이 저장소에서는 독립 모듈) |
| DB | MySQL / PostgreSQL (로컬 MySQL 기준) |
| 이미지 저장 | 로컬 폴더 (S3 는 추후) |
| 이미지 인식 | Claude API: 분석 Haiku 5.5 (D3), 옷 그림 Sonnet 5.6 (D15) |
| 착용 이미지 | Gemini `gemini-nano-banana-3` (D19) |
| 날씨 | 기상청 API 허브 단기예보 (위치 기반) |
| 인증 | 임시 로그인 (개인용) |

선정 이유 상세는 `outfit_recommender.md` 참고.

---

## 4. 실행과 시연

- 실행: [실행.txt](./실행.txt)
- 시연 순서·테스트 계정: [docs/시연.md](./docs/시연.md)

**확인 URL**: `http://localhost:8082/api/health` · 앱은 `npm start` → Expo Go 로 QR 스캔, 웹은 `http://localhost:8081`

---

## 5. 관련 문서

- [PROJECT_GOALS.md](./PROJECT_GOALS.md) — 목표·범위
- [STRUCTURE.md](./STRUCTURE.md) — 아키텍처·폴더
- [BUSINESS_FLOW.md](./BUSINESS_FLOW.md) — 업무 흐름
- [DB_SCHEMA.md](./DB_SCHEMA.md) — DB 스키마
- [API.md](./API.md) — 내부 API + 외부 API
- [docs/작업방식.md](./docs/작업방식.md) — 지금의 동작 방식
- [docs/2026-12-30_작업정리.md](./docs/2026-12-30_작업정리.md) — 확인할 것·나중에 할 것
- [DEV_LOG.md](./DEV_LOG.md) — 날짜별 기록
- [실행.txt](./실행.txt) — 실행 방법 요약
