package com.outfit.service;

/** 위치 기반 날씨. 구현체: {@link StubWeatherService}(기본) / {@link KmaWeatherService}({@code outfit.weather.provider=kma}). */
public interface WeatherService {

    /**
     * @param temp        지금 시각 기온(℃)
     * @param description 화면에 보여 줄 문장 (DB 컬럼 길이 50자 이내)
     * @param feelsLike   체감온도(℃). 옷차림 판단에 쓴다.
     * @param rain        오늘 남은 시간에 비·눈 예보가 있음
     * @param wideRange   일교차가 10℃ 이상
     */
    record Weather(int temp, String description, int feelsLike, boolean rain, boolean wideRange) {
    }

    /** 조회에 실패하면 null (추천은 날씨 없이 계속한다). */
    Weather current(double lat, double lon);
}
