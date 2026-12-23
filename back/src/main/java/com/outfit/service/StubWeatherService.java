package com.outfit.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;

import java.time.LocalDate;

/**
 * 날씨 벤더 확정 전까지 쓰는 임시 구현.
 * 실제 조회 없이 월 기준으로 대략적인 기온을 만들어 반환한다. (추천 로직 개발용 자리 채움)
 */
@Service
@ConditionalOnProperty(prefix = "outfit.weather", name = "provider", havingValue = "stub", matchIfMissing = true)
public class StubWeatherService implements WeatherService {

    private static final Logger log = LoggerFactory.getLogger(StubWeatherService.class);

    @Override
    public Weather current(double lat, double lon) {
        int month = LocalDate.now().getMonthValue();
        int temp = switch (month) {
            case 12, 1, 2 -> 2;
            case 3, 4, 11 -> 14;
            case 5, 6, 9, 10 -> 22;
            default -> 30; // 7,8
        };
        String desc = temp <= 5 ? "추움" : temp >= 28 ? "더움" : "선선함";
        log.debug("[stub-weather] month={} → {}℃ {}", month, temp, desc);
        return new Weather(temp, desc, temp, false, false);
    }
}
