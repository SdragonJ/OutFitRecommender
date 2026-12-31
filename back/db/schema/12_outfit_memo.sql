-- 코디 조합에 남긴 메시지. 좋아요와 따로 둔다. [기존 DB 도] 한 번 실행.
USE outfit;
CREATE TABLE IF NOT EXISTS outfit_memo (
    user_id      BIGINT       NOT NULL COMMENT '소유자',
    character_id VARCHAR(2)   NOT NULL COMMENT '메시지를 남길 때 보던 캐릭터',
    clothes_ids  VARCHAR(120) NOT NULL COMMENT '옷 id 목록(오름차순, 쉼표)',
    message      VARCHAR(100) NOT NULL COMMENT '메시지',
    updated_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, character_id, clothes_ids)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='코디 메시지';
