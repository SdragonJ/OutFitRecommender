package com.outfit.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.outfit.domain.Category;
import com.outfit.domain.Clothes;
import com.outfit.domain.Pattern;
import com.outfit.domain.Season;
import com.outfit.domain.Target;
import com.outfit.service.PhotoBox;

import java.math.BigDecimal;
import java.util.List;

public final class ClothesDtos {

    private ClothesDtos() {
    }

    /** 옷장 목록 / 등록 응답. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record ClothesResponse(
            Long id,
            String imageUrl,
            List<Double> box,
            String cutoutUrl,
            String garmentSvg,
            Category category,
            String color,
            String subType,
            Pattern pattern,
            Integer warmth,
            Integer formality,
            Season season,
            Target target,
            Category aiCategory,
            BigDecimal aiConfidence,
            boolean confirmed
    ) {
        public static ClothesResponse of(Clothes c) {
            return new ClothesResponse(
                    c.getId(), c.getImageUrl(), PhotoBox.parse(c.getPhotoBox()), c.getCutoutUrl(), c.getGarmentSvg(), c.getCategory(), c.getColor(),
                    c.getSubType(), c.getPattern(), c.getWarmth(), c.getFormality(), c.getSeason(), c.getTarget(),
                    c.getAiCategory(), c.getAiConfidence(), c.isConfirmed());
        }
    }

    /** {@code PATCH /api/clothes/{id}} — 카테고리 확정 / 태그 수정. 넘어온 필드만 반영. */
    public record ClothesPatchRequest(
            Category category,
            String color,
            Season season,
            String subType,
            Pattern pattern,
            Integer warmth,
            Integer formality,
            Target target
    ) {
    }
}
