package com.outfit.dto;

import com.outfit.domain.Category;

import java.util.List;

public final class RecommendationDtos {

    private RecommendationDtos() {
    }

    /** {@code POST /api/recommendations} 요청. */
    public record RecommendationRequest(
            String place,
            String mood,
            Double lat,
            Double lon,
            /* "다른 조합 보기": 이미 본 추천 id. 거기 나온 상의+하의 조합은 빼고 고른다. */
            List<Long> seen,
            /* 사용자 선호 (없으면 기본값) */
            Prefs prefs
    ) {
    }

    public record WeatherDto(int temp, String desc) {
    }

    /**
     * @param pattern 무늬: ANY(상관없음) / ONE(한 벌까지, 기본) / SOLID(무지 위주)
     * @param jeans   청바지: MORE(자주) / NORMAL / LESS(덜)
     * @param colors  좋아하는 색 (옷 색 이름)
     */
    public record Prefs(String pattern, String jeans, List<String> colors) {
        public static final Prefs DEFAULT = new Prefs("ONE", "NORMAL", List.of());
    }

    public record ClothesRef(Long id, String imageUrl, String cutoutUrl, String garmentSvg,
                             String subType, Integer warmth) {
    }

    public record ItemDto(Category slot, ClothesRef clothes) {
    }

    public record SetDto(int setNo, List<ItemDto> items) {
    }

    public record RecommendationResponse(
            Long recommendationId,
            WeatherDto weather,
            List<SetDto> sets
    ) {
    }
}
