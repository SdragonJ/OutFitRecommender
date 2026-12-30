package com.outfit.dto;

import com.outfit.domain.Category;
import com.outfit.domain.Target;

import java.util.List;

public final class RecommendationDtos {

    private RecommendationDtos() {
    }

    /** {@code POST /api/recommendations} 요청. */
    /** 코디 보관함의 한 장. season 은 예전에 만든 것이면 null. */
    public record SavedOutfit(String imageUrl, String createdAt, String season, List<Long> clothesIds) {
    }

    public record RecommendationRequest(
            String place,
            String mood,
            Double lat,
            Double lon,
            /* "다른 조합 보기": 이미 본 추천 id. 거기 나온 상의+하의 조합은 빼고 고른다. */
            List<Long> seen,
            /* 사용자 선호 (없으면 기본값) */
            Prefs prefs,
            /* 고른 캐릭터의 성별(MALE/FEMALE). 맞는 옷과 공용 옷만 추천한다. */
            Target gender,
            /* 고른 캐릭터(A~D). 그 캐릭터로 만들어 둔 조합을 우선한다. */
            String character,
            /* 코디 만들기에서 고른 느낌: PURE / MATURE / CUTE / NEAT. 없으면 null */
            String style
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
                             String subType, Integer warmth, Target target) {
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
