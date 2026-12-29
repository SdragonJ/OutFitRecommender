-- 옷의 착용 대상(MALE/FEMALE/UNISEX). [기존 DB 만] 한 번 실행.
USE outfit;
ALTER TABLE clothes
    ADD COLUMN wear_target VARCHAR(10) NOT NULL DEFAULT 'UNISEX' COMMENT '착용 대상 MALE/FEMALE/UNISEX' AFTER sub_type;
-- 종류 이름으로 알 수 있는 것만 먼저 채운다. 나머지는 앱의 옷 수정 화면에서 고친다.
UPDATE clothes SET wear_target = 'FEMALE'
 WHERE sub_type LIKE '%치마%' OR sub_type LIKE '%스커트%' OR sub_type LIKE '%블라우스%' OR sub_type LIKE '%나시%' OR sub_type LIKE '%원피스%';
