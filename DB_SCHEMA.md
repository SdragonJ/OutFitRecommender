# OutFitRecommender DB 스키마

로컬 MySQL `outfit` 데이터베이스의 **테이블 구조**를 시각화한 문서입니다.

> DB 스키마가 변경되면 `back/db/schema/*.sql`과 **이 파일을 함께** 수정합니다.
> 업무 흐름은 [BUSINESS_FLOW.md](./BUSINESS_FLOW.md), API는 [API.md](./API.md)를 보세요.

- 스키마 파일: `back/db/schema/00_database.sql`, `01_users.sql`, `02_clothes.sql`, `03_recommendation.sql`, `04_usage.sql`, `05_clothes_cutout.sql`, `06_clothes_garment.sql`, `07_clothes_attributes.sql`, `08_clothes_photo_box.sql`, `09_outfit_image.sql`, `10_clothes_target.sql`, `11_outfit_like.sql`, `12_outfit_memo.sql` (로컬 DB 적용 완료)
- 적용 스크립트: `back/scripts/setup-mysql.ps1` (작성됨)
- JPA 는 `ddl-auto: validate` — 테이블은 위 SQL 로만 만들고 앱은 매핑만 검증
- 로컬 MySQL 에 `setup-mysql.ps1` 로 적용하고 백엔드 기동(`ddl-auto: validate` 통과)까지 확인함 (2026.12.21)
- `ai_usage` 는 JPA 엔티티 없이 `JdbcTemplate` 으로만 접근한다 (validate 대상 아님)

---

## 1. ER 관계도

```mermaid
erDiagram
    users ||--o{ clothes : "user_id"
    users ||--o{ recommendation : "user_id"
    recommendation ||--|{ recommendation_item : "recommendation_id"
    clothes ||--o{ recommendation_item : "clothes_id"
    users ||--o{ ai_usage : "user_id"
    users ||--o{ outfit_image : "user_id"
    users ||--o{ outfit_like : "user_id"
    users ||--o{ outfit_memo : "user_id"
```

---

## 2. 테이블 목록

| 테이블 | 설명 | 상태 |
|--------|------|------|
| `users` | 계정 (임시 로그인) | ✅ |
| `clothes` | 등록된 옷 1벌 (사진 URL + 메타데이터) | ✅ |
| `recommendation` | 추천 요청 1건 (상황·분위기·날씨) | ✅ |
| `recommendation_item` | 추천 결과 옷 1개 (세트 번호 + 슬롯) | ✅ |
| `ai_usage` | AI 하루 사용량 (사용자·날짜별 횟수) | ✅ |
| `outfit_image` | 착용 이미지 저장 | ✅ |
| `outfit_like` | 좋아요한 조합. 키: 사용자 + 캐릭터 + 옷 id 목록(오름차순). JPA 없이 `JdbcTemplate` | ✅ |
| `outfit_memo` | 코디 조합 메시지(100자). 키는 `outfit_like` 와 같음. `JdbcTemplate` | ✅ |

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
| `photo_box` | VARCHAR(40) | NULL | 사진 속 옷 위치 (0~1 비율). 08 SQL |
| cutout_url | VARCHAR(500) | NULL | 옷 하나만 생성한 상품 이미지 URL (없으면 image_url 사용). 기존 DB 는 `back/db/schema/05_clothes_cutout.sql` 로 추가 |
| garment_svg | MEDIUMTEXT | NULL | 캐릭터에 입히는 옷 SVG 조각 (AI 생성). 기존 DB 는 `back/db/schema/06_clothes_garment.sql` 로 추가 |
| sub_type | VARCHAR(30) | NULL | 세부 종류. 기존 DB 는 `back/db/schema/07_clothes_attributes.sql` 로 아래 4개 컬럼 추가 |
| pattern | VARCHAR(10) | NULL | SOLID / STRIPE / CHECK / PRINT |
| warmth | TINYINT | NULL | 두께 1~5 |
| formality | TINYINT | NULL | 격식 1~5 |
| color | VARCHAR(30) | NULL | 색상 태그 (선택) |
| wear_target | VARCHAR(10) | NOT NULL | 착용 대상 `MALE` / `FEMALE` / `UNISEX`(기본). 10 SQL |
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
| 2026.12.28 | `clothes.wear_target` 추가, `outfit_image` 저장 키에 계절 추가, 문서를 현재 상태로 정리 |

### 3-5. `ai_usage`

AI(유료 API) 하루 사용량 제한용. 사용자별 / 서버 전체 하루 한도를 계산한다 (`outfit.vision.daily-limit-per-user`, `daily-limit-total`).

| 컬럼 | 타입 | 키 | 설명 |
|------|------|----|------|
| user_id | BIGINT | PK(with usage_date) | 사용자 (`users.id`, FK 없음) |
| usage_date | DATE | PK(with user_id) | 사용한 날짜 (Asia/Seoul 기준) |
| call_count | INT | | 그날 AI 분석 호출 횟수 (기본 0) |

- 인덱스: `idx_ai_usage_date(usage_date)` — 서버 전체 합계 조회용
- 호출 직전에 +1 (`INSERT ... ON DUPLICATE KEY UPDATE`), AI 호출이 우리 쪽 잘못 없이 실패하면 −1 로 되돌린다.

### 3-6. `outfit_image`

착용 이미지 캐시이자 코디 보관함의 원본 (FEATURE_SPEC D19·D24).

| 컬럼 | 타입 | 키 | 설명 |
|------|------|----|------|
| user_id | BIGINT | PK(with cache_key) | 사용자 |
| cache_key | VARCHAR(120) | PK | `캐릭터-기본값-계절-계절값:옷id목록` (예전 것은 `캐릭터-값:옷id목록`) |
| image_url | VARCHAR(500) | | 저장한 이미지 |
| created_at | TIMESTAMP | | |
