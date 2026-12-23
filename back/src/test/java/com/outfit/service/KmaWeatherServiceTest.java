package com.outfit.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.assertEquals;

class KmaWeatherServiceTest {

    @Test
    void seoulCityHallGrid() {
        assertEquals(new KmaGrid(60, 127), KmaGrid.of(37.5665, 126.9780));
    }

    @Test
    void picksCurrentHourAndDailyRange() throws Exception {
        String body = "{\"response\":{\"body\":{\"items\":{\"item\":["
                + item("TMP", "0900", "1") + "," + item("TMP", "1400", "7") + "," + item("TMP", "1500", "8") + ","
                + item("TMN", "0600", "-2.0") + "," + item("TMX", "1500", "8.0") + ","
                + item("PTY", "1800", "1") + "," + item("SKY", "1400", "4")
                + "]}}}}";
        WeatherService.Weather w = KmaWeatherService.parse(
                new ObjectMapper().readTree(body), LocalDateTime.of(2026, 12, 23, 14, 30));
        assertEquals(7, w.temp());
        assertEquals("흐림, -2~8℃, 체감 7℃, 우산 챙기세요", w.description());
    }

    private static String item(String category, String time, String value) {
        return "{\"category\":\"" + category + "\",\"fcstDate\":\"20261223\",\"fcstTime\":\"" + time
                + "\",\"fcstValue\":\"" + value + "\"}";
    }
}
