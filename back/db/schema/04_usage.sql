-- OutFitRecommender: AI(유료 API) 하루 사용량 기록
-- 실행: mysql -u root -p outfit < 04_usage.sql   (또는 scripts/setup-mysql.ps1)
-- 사용자별 / 서버 전체 하루 한도 계산에 쓴다 (outfit.vision.daily-limit-per-user, daily-limit-total).

USE outfit;

CREATE TABLE IF NOT EXISTS ai_usage (
    user_id     BIGINT NOT NULL COMMENT '사용자 (users.id)',
    usage_date  DATE   NOT NULL COMMENT '사용한 날짜 (Asia/Seoul 기준)',
    call_count  INT    NOT NULL DEFAULT 0 COMMENT '그날 AI 분석 호출 횟수',
    PRIMARY KEY (user_id, usage_date),
    KEY idx_ai_usage_date (usage_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='AI 분석 하루 사용량';
