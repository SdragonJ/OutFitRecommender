-- 추천 요청 1건(recommendation) + 그 결과 옷들(recommendation_item)
-- 한 요청에서 1~3세트, 세트당 슬롯(TOP/BOTTOM/OUTER/SHOES)별 옷 1개.

USE outfit;

CREATE TABLE IF NOT EXISTS recommendation (
    id            BIGINT      NOT NULL AUTO_INCREMENT,
    user_id       BIGINT      NOT NULL COMMENT '요청자 (users.id)',
    place         VARCHAR(20) NOT NULL COMMENT '회사 / 소개팅 / 운동 / 여행 / 기타',
    mood          VARCHAR(20) NOT NULL COMMENT '캐주얼 / 포멀 / 편하게 등',
    weather_temp  INT         NULL     COMMENT '조회 시각 기온(℃)',
    weather_desc  VARCHAR(50) NULL     COMMENT '날씨 상태 텍스트',
    created_at    TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_recommendation_user (user_id, created_at),
    CONSTRAINT fk_recommendation_user FOREIGN KEY (user_id) REFERENCES users (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE IF NOT EXISTS recommendation_item (
    id                 BIGINT      NOT NULL AUTO_INCREMENT,
    recommendation_id  BIGINT      NOT NULL,
    set_no             INT         NOT NULL COMMENT '세트 번호 (1~3)',
    clothes_id         BIGINT      NOT NULL COMMENT '추천된 옷 (clothes.id)',
    slot               VARCHAR(10) NOT NULL COMMENT 'TOP / BOTTOM / OUTER / SHOES',
    PRIMARY KEY (id),
    UNIQUE KEY uk_reco_item_slot (recommendation_id, set_no, slot),
    KEY idx_reco_item_clothes (clothes_id),
    CONSTRAINT fk_reco_item_reco FOREIGN KEY (recommendation_id) REFERENCES recommendation (id) ON DELETE CASCADE,
    CONSTRAINT fk_reco_item_clothes FOREIGN KEY (clothes_id) REFERENCES clothes (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
