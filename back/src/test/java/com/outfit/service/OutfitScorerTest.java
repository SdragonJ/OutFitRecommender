package com.outfit.service;

import com.outfit.domain.Category;
import com.outfit.domain.Clothes;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

class OutfitScorerTest {

    private static Clothes clothes(long id, String color, String subType, int warmth) {
        Clothes c = new Clothes();
        c.setId(id);
        c.setColor(color);
        c.setSubType(subType);
        c.setWarmth(warmth);
        c.setFormality(3);
        return c;
    }

    private static List<Map<Category, Clothes>> run(String mood, int feelsLike, List<Clothes> tops,
                                                    List<Clothes> bottoms, List<Clothes> outers) {
        return OutfitScorer.recommend(tops, bottoms, outers, List.of(),
                new OutfitScorer.Context("약속", mood, feelsLike, false, false, false, Set.of(), Set.of(), null), 3);
    }

    @Test
    void styleChoosesDifferentClothes() {
        Clothes blouse = clothes(1, "CREAM", "블라우스", 2);
        Clothes crop = clothes(2, "BLACK", "크롭 니트", 1);
        Clothes skirt = clothes(3, "BLACK", "치마", 2);
        for (var expected : Map.of("MATURE", blouse, "CUTE", crop).entrySet()) {
            var sets = OutfitScorer.recommend(List.of(blouse, crop), List.of(skirt), List.of(), List.of(),
                    new OutfitScorer.Context("약속", "캐주얼", 0, false, false, true, Set.of(), Set.of(), null,
                            Set.of(), expected.getKey()), 1);
            assertEquals(expected.getValue(), sets.get(0).get(Category.TOP));
        }
    }

    @Test
    void colorTableOrdersSets() {
        Clothes white = clothes(1, "WHITE", "셔츠", 2);
        Clothes cream = clothes(2, "CREAM", "면바지", 3);
        Clothes black = clothes(3, "BLACK", "슬랙스", 3);
        var sets = run("캐주얼", 20, List.of(white), List.of(cream, black), List.of());
        assertEquals(black, sets.get(0).get(Category.BOTTOM));
    }

    @Test
    void denimOnDenimIsRankedLastAndFormalExcludesJeans() {
        Clothes denimShirt = clothes(1, "MID_DENIM", "셔츠", 2);
        Clothes white = clothes(2, "WHITE", "셔츠", 2);
        Clothes jeans = clothes(3, "MID_DENIM", "청바지", 3);
        Clothes slacks = clothes(4, "GREY", "슬랙스", 3);

        var casual = run("캐주얼", 20, List.of(denimShirt, white), List.of(jeans), List.of());
        assertEquals(white, casual.get(0).get(Category.TOP));

        var formal = run("포멀", 20, List.of(white), List.of(jeans, slacks), List.of());
        assertFalse(formal.stream().anyMatch(s -> s.get(Category.BOTTOM) == jeans));
    }

    @Test
    void shownPairsAreSkipped() {
        Clothes top = clothes(1, "WHITE", "셔츠", 2);
        Clothes black = clothes(2, "BLACK", "슬랙스", 3);
        Clothes grey = clothes(3, "GREY", "슬랙스", 3);
        var sets = OutfitScorer.recommend(List.of(top), List.of(black, grey), List.of(), List.of(),
                new OutfitScorer.Context("약속", "캐주얼", 20, false, false, false, Set.of(),
                        Set.of(OutfitScorer.pairKey(1L, 2L)), null), 3);
        assertEquals(1, sets.size());
        assertEquals(grey, sets.get(0).get(Category.BOTTOM));
    }

    @Test
    void preferencesChangeOrder() {
        Clothes top = clothes(1, "WHITE", "셔츠", 2);
        Clothes black = clothes(2, "BLACK", "슬랙스", 3);
        Clothes cream = clothes(3, "CREAM", "면바지", 3);
        var prefs = new com.outfit.dto.RecommendationDtos.Prefs("ONE", "NORMAL", List.of("CREAM"));
        // 크림은 색 점수가 낮지만(화이트+크림 = 1) 좋아하는 색 가점만으로는 검정(3)을 넘지 못한다
        var sets = OutfitScorer.recommend(List.of(top), List.of(cream, black), List.of(), List.of(),
                new OutfitScorer.Context("약속", "캐주얼", 20, false, false, false, Set.of(), Set.of(), prefs), 3);
        assertEquals(black, sets.get(0).get(Category.BOTTOM));

        Clothes jeans = clothes(4, "MID_DENIM", "청바지", 3);
        var likesJeans = new com.outfit.dto.RecommendationDtos.Prefs("ONE", "MORE", List.of("MID_DENIM"));
        Clothes grey = clothes(5, "KHAKI", "면바지", 3);
        var jeansFirst = OutfitScorer.recommend(List.of(top), List.of(grey, jeans), List.of(), List.of(),
                new OutfitScorer.Context("약속", "캐주얼", 20, false, false, false, Set.of(), Set.of(), likesJeans), 3);
        assertEquals(jeans, jeansFirst.get(0).get(Category.BOTTOM));
    }

    @Test
    void coldWeatherPicksThickTopAndOuter() {
        Clothes thin = clothes(1, "WHITE", "티셔츠", 1);
        Clothes knit = clothes(2, "WHITE", "니트", 4);
        Clothes pants = clothes(3, "BLACK", "슬랙스", 3);
        Clothes padding = clothes(4, "BLACK", "패딩", 5);
        var sets = run("캐주얼", 0, List.of(thin, knit), List.of(pants), List.of(padding));
        assertEquals(knit, sets.get(0).get(Category.TOP));
        assertEquals(padding, sets.get(0).get(Category.OUTER));
        assertEquals(1, sets.size());
    }

    @Test
    void savedComboComesFirstEvenIfRecentlyShown() {
        Clothes top = clothes(1, "WHITE", "셔츠", 2);
        Clothes black = clothes(2, "BLACK", "슬랙스", 3);
        Clothes grey = clothes(3, "GREY", "슬랙스", 3);
        var sets = OutfitScorer.recommend(List.of(top), List.of(black, grey), List.of(), List.of(),
                new OutfitScorer.Context("약속", "캐주얼", 20, false, false, false, Set.of(1L, 3L), Set.of(), null,
                        Set.of(OutfitScorer.comboKey(List.of(3L, 1L)))), 2);
        assertEquals(grey, sets.get(0).get(Category.BOTTOM));
    }
}
