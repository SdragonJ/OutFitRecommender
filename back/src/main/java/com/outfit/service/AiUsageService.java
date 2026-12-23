package com.outfit.service;

import com.outfit.config.OutfitProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.ZoneId;

/**
 * AI(유료 API) 하루 사용량 제한. 테이블: {@code ai_usage} (db/schema/04_usage.sql).
 * 사용자별 한도와 서버 전체 한도 둘 다 넘지 않을 때만 호출을 허용하고, 허용하면 1 올린다.
 * (콘솔의 월 지출 한도와는 별개의 앱 안쪽 안전장치.)
 */
@Service
public class AiUsageService {

    private static final Logger log = LoggerFactory.getLogger(AiUsageService.class);
    private static final ZoneId ZONE = ZoneId.of("Asia/Seoul");

    private final JdbcTemplate jdbc;
    private final OutfitProperties props;

    public AiUsageService(JdbcTemplate jdbc, OutfitProperties props) {
        this.jdbc = jdbc;
        this.props = props;
    }

    /** 한도 안이면 사용량 +1 하고 통과, 넘으면 429. */
    @Transactional
    public void consume(Long userId) {
        LocalDate today = LocalDate.now(ZONE);
        int perUser = props.getVision().getDailyLimitPerUser();
        int total = props.getVision().getDailyLimitTotal();

        int mine = count("SELECT COALESCE(SUM(call_count), 0) FROM ai_usage WHERE user_id = ? AND usage_date = ?",
                userId, today);
        if (mine >= perUser) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "오늘 사진 분석 횟수(" + perUser + "회)를 모두 썼어요. 내일 다시 시도해 주세요.");
        }
        int all = count("SELECT COALESCE(SUM(call_count), 0) FROM ai_usage WHERE usage_date = ?", today);
        if (all >= total) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "오늘 서버의 사진 분석 한도에 도달했어요. 내일 다시 시도해 주세요.");
        }
        jdbc.update("INSERT INTO ai_usage (user_id, usage_date, call_count) VALUES (?, ?, 1) "
                + "ON DUPLICATE KEY UPDATE call_count = call_count + 1", userId, today);
        log.debug("[ai-usage] user={} 오늘 {}/{} (전체 {}/{})", userId, mine + 1, perUser, all + 1, total);
    }

    /** AI 호출이 우리 쪽 사정이 아닌 이유로 실패했을 때 올린 사용량을 되돌린다. */
    @Transactional
    public void refund(Long userId) {
        jdbc.update("UPDATE ai_usage SET call_count = GREATEST(call_count - 1, 0) "
                + "WHERE user_id = ? AND usage_date = ?", userId, LocalDate.now(ZONE));
    }

    private int count(String sql, Object... args) {
        Integer n = jdbc.queryForObject(sql, Integer.class, args);
        return n == null ? 0 : n;
    }
}
