-- 등록된 옷 1벌 (사진 URL + 메타데이터)
-- 사진 원본은 S3, 여기엔 URL·태그만. 카테고리는 "AI 제안 + 사용자 확정".

USE outfit;

CREATE TABLE IF NOT EXISTS clothes (
    id             BIGINT       NOT NULL AUTO_INCREMENT,
    user_id        BIGINT       NOT NULL COMMENT '소유자 (users.id)',
    category       VARCHAR(10)  NULL     COMMENT 'TOP / BOTTOM / OUTER / SHOES (사용자 확정값)',
    image_url      VARCHAR(500) NOT NULL COMMENT 'S3 객체 URL',
    photo_box      VARCHAR(40)  NULL     COMMENT '사진 속 옷 위치 "x1,y1,x2,y2" (0~1 비율)',
    cutout_url     VARCHAR(500) NULL     COMMENT '배경 제거한 옷 PNG URL (없으면 image_url 사용)',
    garment_svg    MEDIUMTEXT   NULL     COMMENT '캐릭터에 입히는 옷 SVG 조각 (AI 생성)',
    color          VARCHAR(30)  NULL     COMMENT '색상 태그 (선택)',
    sub_type       VARCHAR(30)  NULL     COMMENT '세부 종류 (셔츠, 니트, 슬랙스 ...)',
    wear_target    VARCHAR(10)  NOT NULL DEFAULT 'UNISEX' COMMENT '착용 대상 MALE/FEMALE/UNISEX',
    pattern        VARCHAR(10)  NULL     COMMENT 'SOLID / STRIPE / CHECK / PRINT',
    warmth         TINYINT      NULL     COMMENT '두께 1(아주 얇음)~5(패딩급)',
    formality      TINYINT      NULL     COMMENT '격식 1(운동복)~5(정장)',
    season         VARCHAR(10)  NULL     COMMENT 'SPRING / SUMMER / FALL / WINTER / ALL (선택)',
    ai_category    VARCHAR(10)  NULL     COMMENT 'Vision API 가 제안한 카테고리',
    ai_confidence  DECIMAL(4,3) NULL     COMMENT '제안 확신도 0~1',
    confirmed      CHAR(1)      NOT NULL DEFAULT 'N' COMMENT '사용자 확정 여부 Y/N',
    created_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_clothes_user_category (user_id, category),
    CONSTRAINT fk_clothes_user FOREIGN KEY (user_id) REFERENCES users (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
