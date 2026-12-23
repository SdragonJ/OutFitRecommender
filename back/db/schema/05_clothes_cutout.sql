-- 기존 DB 용 마이그레이션: 옷 배경 제거 이미지 URL 컬럼 추가 (2026.12.22)
-- 02_clothes.sql 로 새로 만든 DB 는 이미 컬럼이 있으니 실행하지 않는다 (이미 있으면 오류).

USE outfit;

ALTER TABLE clothes
    ADD COLUMN cutout_url VARCHAR(500) NULL COMMENT '배경 제거한 옷 PNG URL (없으면 image_url 사용)' AFTER image_url;
