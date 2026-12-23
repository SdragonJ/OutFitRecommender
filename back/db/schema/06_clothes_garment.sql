-- 기존 DB 용 마이그레이션: 캐릭터에 입힐 옷 그림(SVG) 컬럼 추가 (2026.12.23)
-- 02_clothes.sql 로 새로 만든 DB 는 이미 컬럼이 있으니 실행하지 않는다 (이미 있으면 오류).

USE outfit;

ALTER TABLE clothes
    ADD COLUMN garment_svg MEDIUMTEXT NULL COMMENT '캐릭터에 입히는 옷 SVG 조각 (AI 생성, 없으면 아직 안 그림)' AFTER cutout_url;
