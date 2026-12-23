-- 캐릭터 착용 이미지 캐시 (D19): 같은 캐릭터 + 같은 옷 조합은 다시 만들지 않는다.
USE outfit;
CREATE TABLE IF NOT EXISTS outfit_image (
    user_id    BIGINT       NOT NULL COMMENT '소유자',
    cache_key  VARCHAR(120) NOT NULL COMMENT '캐릭터 + 옷 id 목록 (예: A:19,20)',
    image_url  VARCHAR(500) NOT NULL,
    created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, cache_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='캐릭터 착용 이미지';
