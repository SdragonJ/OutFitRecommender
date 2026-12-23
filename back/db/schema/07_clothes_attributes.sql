-- 기존 DB 용 마이그레이션: 추천 점수에 쓰는 옷 정보 컬럼 추가 (2026.12.23)
-- 02_clothes.sql 로 새로 만든 DB 는 이미 컬럼이 있으니 실행하지 않는다 (이미 있으면 오류).

USE outfit;

ALTER TABLE clothes
    ADD COLUMN sub_type  VARCHAR(30) NULL COMMENT '세부 종류 (셔츠, 니트, 슬랙스 ...)' AFTER color,
    ADD COLUMN pattern   VARCHAR(10) NULL COMMENT 'SOLID / STRIPE / CHECK / PRINT' AFTER sub_type,
    ADD COLUMN warmth    TINYINT     NULL COMMENT '두께 1(아주 얇음)~5(패딩급)' AFTER pattern,
    ADD COLUMN formality TINYINT     NULL COMMENT '격식 1(운동복)~5(정장)' AFTER warmth;
