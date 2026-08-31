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

> 로컬 경로: `C:\Project\OutFitRecommender` · GitHub: (미연결)

---

## 1. 현재 상태

```mermaid
flowchart LR
  subgraph Done["완료"]
    D1["기획 확정 (화면 구조까지)"]
    D2["저장소 문서 세트 초안"]
  end
  subgraph NextUp["다음 작업"]
    N1["백엔드 골격 + 로컬 MySQL 스키마"]
    N2["소셜 로그인 1종"]
    N3["옷 등록 (사진 업로드 + 카테고리)"]
    N4["대화형 추천 입력 + 코디 조합 로직"]
    N5["Expo 앱 화면 5종"]
  end
  Done --> NextUp
```

| 항목 | 상태 | 비고 |
|------|------|------|
| 기획 (화면 구조) | ✅ | `outfit_recommender.md` |
| 저장소 문서 초안 | ✅ | 이 커밋 |
| 백엔드 골격 + DB 스키마 | ❌ | Spring Boot + 로컬 MySQL |
| 소셜 로그인 | ❌ | 종류 미정 |
| 옷 등록 / 옷장 | ❌ | 사진 → S3, 카테고리 |
| 대화형 추천 + 결과 | ❌ | MVP 핵심 |
| 가상 피팅 | ❌ | MVP 이후 (스파이크) |

---

## 2. 한 줄 목표

**로그인 → 옷 등록 → 대화형 상황 입력 → 텍스트 기반 코디 추천** 이
한 사이클 끊기지 않고 도는 **Expo Go 데모 앱**을 완성한다.

---

## 3. 기술 스택 (기획 확정)

| 영역 | 선택 |
|------|------|
| 앱 | React Native + Expo (Expo Go QR 데모, 앱스토어 미배포) |
| 백엔드 | Spring Boot (프로젝트 1과 공용 예정, 이 저장소에서는 독립 모듈) |
| DB | MySQL / PostgreSQL (로컬 MySQL 기준) |
| 이미지 저장 | S3 등 오브젝트 스토리지 |
| 이미지 인식 | Vision 계열 API — **상세 미정** |
| 날씨 | 위치 기반 날씨 API — **상세 미정** |
| 인증 | 소셜 로그인 1종 — 방식 미정 |

선정 이유 상세는 `outfit_recommender.md` 참고.

---

## 4. 실행 방법

순서·명령어는 [실행.txt](./실행.txt) 참고. (현재는 코드 미착수 → 착수 후 기준 예정 절차)

**확인 URL/방식(예정)**: Back `http://localhost:8082/api/health` · 앱 `npx expo start` → Expo Go로 QR 스캔

---

## 5. 관련 문서

- [PROJECT_GOALS.md](./PROJECT_GOALS.md) — 목표·범위
- [STRUCTURE.md](./STRUCTURE.md) — 아키텍처·폴더
- [BUSINESS_FLOW.md](./BUSINESS_FLOW.md) — 업무 흐름
- [DB_SCHEMA.md](./DB_SCHEMA.md) — DB 스키마
- [API.md](./API.md) — 내부 API + 외부 API
- [DEV_LOG.md](./DEV_LOG.md) — 날짜별 기록
- [실행.txt](./실행.txt) — 실행 방법 요약
