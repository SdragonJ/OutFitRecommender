-- 소셜 로그인 계정
-- 로그인 방식(kakao/google 등)은 미정 — provider 컬럼으로 확장 가능하게만 둔다.

USE outfit;

CREATE TABLE IF NOT EXISTS users (
    id            BIGINT       NOT NULL AUTO_INCREMENT,
    provider      VARCHAR(20)  NOT NULL COMMENT '소셜 로그인 종류 (kakao/google 등)',
    provider_uid  VARCHAR(100) NOT NULL COMMENT '제공사 사용자 고유 ID',
    nickname      VARCHAR(50)  NULL     COMMENT '표시 이름',
    created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_users_provider (provider, provider_uid)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
