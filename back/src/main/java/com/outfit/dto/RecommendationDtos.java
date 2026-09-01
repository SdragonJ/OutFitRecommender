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
            Double lon
    ) {
    }

    public record WeatherDto(int temp, String desc) {
    }

    public record ClothesRef(Long id, String imageUrl) {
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
