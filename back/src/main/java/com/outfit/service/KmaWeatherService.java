package com.outfit.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.outfit.config.OutfitProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 기상청 단기예보 (API허브 {@code getVilageFcst}, FEATURE_SPEC §3 / D4).
 * 오늘 02시 발표분 하나로 지금 기온·최저/최고·강수를 얻는다. 같은 격자는 30분 캐시.
 */
@Service
@ConditionalOnProperty(prefix = "outfit.weather", name = "provider", havingValue = "kma")
public class KmaWeatherService implements WeatherService {

    private static final Logger log = LoggerFactory.getLogger(KmaWeatherService.class);

    private static final String URL =
            "https://apihub.kma.go.kr/api/typ02/openApi/VilageFcstInfoService_2.0/getVilageFcst";
    private static final ZoneId ZONE = ZoneId.of("Asia/Seoul");
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("yyyyMMdd");
    private static final Duration CACHE_TTL = Duration.ofMinutes(30);

    private record Cached(Weather weather, LocalDateTime at) {
    }

    private final String apiKey;
    private final ObjectMapper json = new ObjectMapper();
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    private final Map<KmaGrid, Cached> cache = new ConcurrentHashMap<>();

    public KmaWeatherService(OutfitProperties props) {
        this.apiKey = props.getWeather().getApiKey();
    }

    @Override
    public Weather current(double lat, double lon) {
        KmaGrid grid = KmaGrid.of(lat, lon);
        LocalDateTime now = LocalDateTime.now(ZONE);
        Cached hit = cache.get(grid);
        if (hit != null && hit.at().plus(CACHE_TTL).isAfter(now) && hit.at().getHour() == now.getHour()) {
            return hit.weather();
        }
        try {
            Weather w = parse(json.readTree(fetch(grid, now)), now);
            cache.put(grid, new Cached(w, now));
            return w;
        } catch (IOException | RuntimeException e) {
            // 예외 메시지에 요청 주소(인증키 포함)가 섞이지 않게 종류만 남긴다.
            log.warn("기상청 날씨 조회 실패 nx={} ny={}: {}", grid.nx(), grid.ny(), e.getClass().getSimpleName());
            return null;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return null;
        }
    }

    private String fetch(KmaGrid grid, LocalDateTime now) throws IOException, InterruptedException {
        // 02시 발표분은 02:10 쯤부터 받을 수 있다. 그 전에는 전날 23시 발표분을 쓴다.
        boolean early = now.getHour() < 2 || (now.getHour() == 2 && now.getMinute() < 15);
        String baseDate = (early ? now.minusDays(1) : now).format(DATE);
        String baseTime = early ? "2300" : "0200";
        String url = URL + "?pageNo=1&numOfRows=600&dataType=JSON&base_date=" + baseDate
                + "&base_time=" + baseTime + "&nx=" + grid.nx() + "&ny=" + grid.ny() + "&authKey=" + apiKey;
        HttpResponse<String> res = http.send(
                HttpRequest.newBuilder(URI.create(url)).timeout(Duration.ofSeconds(10)).build(),
                HttpResponse.BodyHandlers.ofString());
        if (res.statusCode() != 200) {
            throw new IllegalStateException("HTTP " + res.statusCode());
        }
        return res.body();
    }

    /** 응답에서 오늘 값만 골라 낸다. */
    static Weather parse(JsonNode root, LocalDateTime now) {
        String today = now.format(DATE);
        int hour = now.getHour();
        Map<String, Double> current = new HashMap<>();
        Double min = null;
        Double max = null;
        boolean wet = false;

        for (JsonNode item : root.path("response").path("body").path("items").path("item")) {
            if (!today.equals(item.path("fcstDate").asText())) {
                continue;
            }
            String category = item.path("category").asText();
            int at = Integer.parseInt(item.path("fcstTime").asText()) / 100;
            String value = item.path("fcstValue").asText();
            switch (category) {
                case "TMN" -> min = Double.parseDouble(value);
                case "TMX" -> max = Double.parseDouble(value);
                case "PTY" -> wet |= at >= hour && !"0".equals(value);
                default -> {
                }
            }
            // 지금 시각에 가장 가까운 예보를 고른다 (0~2시처럼 지금 시각 값이 없으면 첫 값)
            if ((category.equals("TMP") || category.equals("SKY") || category.equals("WSD") || category.equals("REH"))
                    && (at <= hour || !current.containsKey(category))) {
                current.put(category, Double.parseDouble(value));
            }
        }
        Double temp = current.get("TMP");
        if (temp == null) {
            throw new IllegalStateException("오늘 기온 예보가 없음");
        }
        int feels = (int) Math.round(feelsLike(temp, current.getOrDefault("WSD", 0.0),
                current.getOrDefault("REH", 50.0), now.getMonthValue()));

        StringBuilder desc = new StringBuilder(switch (current.getOrDefault("SKY", 1.0).intValue()) {
            case 3 -> "구름많음";
            case 4 -> "흐림";
            default -> "맑음";
        });
        if (min != null && max != null) {
            desc.append(", ").append(Math.round(min)).append('~').append(Math.round(max)).append('℃');
        }
        desc.append(", 체감 ").append(feels).append('℃');
        if (wet) {
            desc.append(", 우산 챙기세요");
        }
        boolean wideRange = min != null && max != null && max - min >= ScoringRules.WIDE_DAILY_RANGE;
        return new Weather((int) Math.round(temp), desc.toString(), feels, wet, wideRange);
    }

    /** 기상청 체감온도 산출식. 5~9월은 습도, 그 외에는 바람을 반영한다. */
    static double feelsLike(double temp, double windMs, double humidity, int month) {
        if (month >= 5 && month <= 9) {
            double tw = temp * Math.atan(0.151977 * Math.sqrt(humidity + 8.313659))
                    + Math.atan(temp + humidity) - Math.atan(humidity - 1.67633)
                    + 0.00391838 * Math.pow(humidity, 1.5) * Math.atan(0.023101 * humidity) - 4.686035;
            return -0.2442 + 0.55399 * tw + 0.45535 * temp - 0.0022 * tw * tw + 0.00278 * tw * temp + 3.0;
        }
        if (temp > 10 || windMs < 1.3) {
            return temp;
        }
        double v = Math.pow(windMs * 3.6, 0.16);
        return 13.12 + 0.6215 * temp - 11.37 * v + 0.3965 * v * temp;
    }
}
