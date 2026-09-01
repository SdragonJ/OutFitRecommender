package com.outfit.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.outfit.domain.Category;
import com.outfit.domain.Clothes;
import com.outfit.domain.Season;

import java.math.BigDecimal;

public final class ClothesDtos {

    private ClothesDtos() {
    }

    /** 옷장 목록 / 등록 응답. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record ClothesResponse(
            Long id,
            String imageUrl,
            Category category,
            String color,
            Season season,
            Category aiCategory,
            BigDecimal aiConfidence,
            boolean confirmed
    ) {
        public static ClothesResponse of(Clothes c) {
            return new ClothesResponse(
                    c.getId(), c.getImageUrl(), c.getCategory(), c.getColor(), c.getSeason(),
                    c.getAiCategory(), c.getAiConfidence(), c.isConfirmed());
        }
    }

    /** {@code PATCH /api/clothes/{id}} — 카테고리 확정 / 태그 수정. 넘어온 필드만 반영. */
    public record ClothesPatchRequest(
            Category category,
            String color,
            Season season
    ) {
    }
}
