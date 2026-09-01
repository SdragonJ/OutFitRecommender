# OutFitRecommender DB 스키마

로컬 MySQL `outfit` 데이터베이스의 **테이블 구조**를 시각화한 문서입니다.

> DB 스키마가 변경되면 `back/db/schema/*.sql`과 **이 파일을 함께** 수정합니다.
> 업무 흐름은 [BUSINESS_FLOW.md](./BUSINESS_FLOW.md), API는 [API.md](./API.md)를 보세요.

- 스키마 파일: `back/db/schema/00_database.sql`, `01_users.sql`, `02_clothes.sql`, `03_recommendation.sql` (작성됨)
- 적용 스크립트: `back/scripts/setup-mysql.ps1` (작성됨)
- JPA 는 `ddl-auto: validate` — 테이블은 위 SQL 로만 만들고 앱은 매핑만 검증
- 초안 상태 — DB 적용/검증은 아직 안 함 (JDK·MySQL 없는 환경)

---

## 1. ER 관계도

```mermaid
erDiagram
    users ||--o{ clothes : "user_id"
    users ||--o{ recommendation : "user_id"
    recommendation ||--|{ recommendation_item : "recommendation_id"
    clothes ||--o{ recommendation_item : "clothes_id"
```

---

## 2. 테이블 목록

| 테이블 | 설명 | 상태 |
|--------|------|------|
| `users` | 소셜 로그인 계정 | 🟡 SQL·엔티티 작성 (DB 미적용) |
| `clothes` | 등록된 옷 1벌 (사진 URL + 메타데이터) | 🟡 SQL·엔티티 작성 (DB 미적용) |
| `recommendation` | 추천 요청 1건 (상황·분위기·날씨) | 🟡 SQL·엔티티 작성 (DB 미적용) |
| `recommendation_item` | 추천 결과 옷 1개 (세트 번호 + 슬롯) | 🟡 SQL·엔티티 작성 (DB 미적용) |

카테고리·슬롯 값은 별도 코드 테이블 없이 애플리케이션 상수로 관리한다(MVP 단순화).

---

## 3. 테이블 상세

### 3-1. `users`

| 컬럼 | 타입 | 키 | 설명 |
|------|------|----|------|
| id | BIGINT AI | PK | |
| provider | VARCHAR(20) | UK(with provider_uid) | 소셜 로그인 종류 (kakao/google 등, 미정) |
| provider_uid | VARCHAR(100) | UK(with provider) | 제공사 사용자 고유 ID |
| nickname | VARCHAR(50) | | 표시 이름 |
| created_at | TIMESTAMP | | |
| updated_at | TIMESTAMP | | |

### 3-2. `clothes`

| 컬럼 | 타입 | 키 | 설명 |
|------|------|----|------|
| id | BIGINT AI | PK | |
| user_id | BIGINT | FK → users | 소유자 |
| category | VARCHAR(10) | idx | `TOP` / `BOTTOM` / `OUTER` / `SHOES` (사용자 확정값) |
| image_url | VARCHAR(500) | | S3 객체 URL |
| color | VARCHAR(30) | NULL | 색상 태그 (선택) |
| season | VARCHAR(10) | NULL | `SPRING` / `SUMMER` / `FALL` / `WINTER` / `ALL` (선택) |
| ai_category | VARCHAR(10) | NULL | Vision API가 제안한 카테고리 |
| ai_confidence | DECIMAL(4,3) | NULL | 제안 확신도 0~1 |
| confirmed | CHAR(1) | | 사용자 확정 여부 Y/N |
| created_at | TIMESTAMP | | |
| updated_at | TIMESTAMP | | |

### 3-3. `recommendation`

| 컬럼 | 타입 | 키 | 설명 |
|------|------|----|------|
| id | BIGINT AI | PK | |
| user_id | BIGINT | FK → users | |
| place | VARCHAR(20) | | 회사 / 소개팅 / 운동 / 여행 / 기타 |
| mood | VARCHAR(20) | | 캐주얼 / 포멀 / 편하게 등 |
| weather_temp | INT | NULL | 조회 시각 기온(℃) |
| weather_desc | VARCHAR(50) | NULL | 날씨 상태 텍스트 |
| created_at | TIMESTAMP | | |

### 3-4. `recommendation_item`

| 컬럼 | 타입 | 키 | 설명 |
|------|------|----|------|
| id | BIGINT AI | PK | |
| recommendation_id | BIGINT | FK → recommendation | |
| set_no | INT | | 세트 번호 (1~3) |
| clothes_id | BIGINT | FK → clothes | 추천된 옷 |
| slot | VARCHAR(10) | | `TOP` / `BOTTOM` / `OUTER` / `SHOES` |

UNIQUE: `(recommendation_id, set_no, slot)` — 한 세트에서 슬롯당 옷 1개.

---

## 4. 시드 데이터 (계획)

| 대상 | 내용 |
|------|------|
| users | 로컬 테스트 계정 1개 (소셜 로그인 mock) |
| clothes | 상의/하의/아우터/신발 각 1~2벌 (샘플 이미지) |

---

## 5. 변경 이력

| 날짜 | 내용 |
|------|------|
| 2026.08.31 | 문서 최초 작성 — `users` / `clothes` / `recommendation` / `recommendation_item` 4테이블 초안 |
