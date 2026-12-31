-- 좋아요한 코디 조합. 착용 이미지(outfit_image)를 다시 만들어도 남도록 따로 둔다. [기존 DB 도] 한 번 실행.
USE outfit;
CREATE TABLE IF NOT EXISTS outfit_like (
    user_id      BIGINT       NOT NULL COMMENT '소유자',
    character_id VARCHAR(2)   NOT NULL COMMENT '좋아요할 때 보던 캐릭터',
    clothes_ids  VARCHAR(120) NOT NULL COMMENT '옷 id 목록(오름차순, 쉼표)',
    created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, character_id, clothes_ids)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='좋아요한 코디';
