-- 옷 사진을 자르지 않고 원본을 저장하면서, 그 사진에서 옷이 있는 위치를 함께 둔다. [기존 DB 만] 한 번 실행.
USE outfit;
ALTER TABLE clothes
    ADD COLUMN photo_box VARCHAR(40) NULL COMMENT '사진 속 옷 위치 "x1,y1,x2,y2" (0~1 비율)' AFTER image_url;
