package com.outfit.service;

/**
 * 위치 기반 현재 날씨. 추천 요청당 1회 호출.
 * 벤더(OpenWeather / 기상청 등)는 미정 — PROJECT_GOALS.md §5.
 */
public interface WeatherService {

    record Weather(int temp, String description) {
    }

    Weather current(double lat, double lon);
}
