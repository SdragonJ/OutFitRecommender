package com.outfit.service;

import java.util.List;
import java.util.Map;
import java.util.Set;

/** 코디 점수 규칙의 숫자 모음 (FEATURE_SPEC §4~§6). 값을 바꾸면 문서도 같이 고친다. */
final class ScoringRules {

    private ScoringRules() {
    }

    // ── 색 조합 (§5): 3 = 아주 잘 어울림, 2 = 무난, 1 = 비추천. 표에 없으면 무난(D11) ──
    static final int COLOR_DEFAULT = 2;
    static final int DENIM_ON_DENIM = 1;
    static final double COLOR_WEIGHT = 2.0;

    private static final List<String> BOTTOMS =
            List.of("BLACK", "CREAM", "YELLOW_BEIGE", "GREY", "BROWN", "KHAKI");

    /** 상의 색 → 하의(BOTTOMS 순서) 점수 */
    static final Map<String, int[]> COLOR_TABLE = Map.of(
            "WHITE", new int[]{3, 1, 2, 3, 2, 2},
            "GREY", new int[]{3, 3, 2, 1, 2, 3},
            "BEIGE", new int[]{2, 1, 1, 2, 3, 3},
            "KHAKI", new int[]{2, 3, 3, 2, 2, 1},
            "NAVY", new int[]{2, 3, 3, 3, 2, 1},
            "BLACK", new int[]{1, 3, 3, 3, 2, 2},
            "LIGHT_DENIM", new int[]{2, 3, 2, 2, 3, 3},
            "MID_DENIM", new int[]{2, 3, 3, 2, 3, 2});

    static final Set<String> DENIM_COLORS = Set.of("LIGHT_DENIM", "MID_DENIM");
    static final Set<String> BRIGHT_BOTTOMS = Set.of("WHITE", "CREAM");

    static int color(String top, String bottom) {
        int[] row = top == null ? null : COLOR_TABLE.get(top);
        int column = bottom == null ? -1 : BOTTOMS.indexOf(bottom);
        return row == null || column < 0 ? COLOR_DEFAULT : row[column];
    }

    // ── 날씨 (§6): 체감온도 구간별 상의·아우터 두께 ──
    enum Outer { NONE, OPTIONAL, REQUIRED }

    record Band(int from, int topMin, int topMax, Outer outer, int outerMin, int outerMax) {
    }

    private static final List<Band> BANDS = List.of(
            new Band(28, 1, 1, Outer.NONE, 0, 0),
            new Band(23, 1, 2, Outer.NONE, 0, 0),
            new Band(17, 2, 3, Outer.OPTIONAL, 1, 2),
            new Band(12, 2, 3, Outer.REQUIRED, 2, 3),
            new Band(5, 3, 4, Outer.REQUIRED, 3, 4),
            new Band(Integer.MIN_VALUE, 3, 5, Outer.REQUIRED, 4, 5));

    static Band band(int feelsLike) {
        return BANDS.stream().filter(b -> feelsLike >= b.from()).findFirst().orElseThrow();
    }

    static final int WIDE_DAILY_RANGE = 10;
    static final double RAIN_BRIGHT_BOTTOM_PENALTY = 1.0;
    /** 두께가 구간을 벗어난 옷밖에 없을 때, 한 단계 벗어날 때마다 감점 */
    static final double WARMTH_GAP_PENALTY = 1.5;

    // ── 상황 ──
    static final String FORMAL_MOOD = "포멀";
    static final Map<String, Integer> PLACE_FORMALITY =
            Map.of("회사", 4, "학교", 3, "데이트", 4, "약속", 3, "운동", 1);
    static final Map<String, Integer> MOOD_FORMALITY = Map.of("포멀", 5, "캐주얼", 3, "미니멀", 3);
    /** 착용 이미지를 이미 만들어 둔 조합의 가산점. 날씨·상황 점수를 크게 뒤집지 않을 정도 (비용 절감) */
    static final double SAVED_BONUS = 2.0;
    static final int FORMALITY_DEFAULT = 3;
    static final double FORMALITY_MAX_SCORE = 3.0;

    static double targetFormality(String place, String mood) {
        return (PLACE_FORMALITY.getOrDefault(place, FORMALITY_DEFAULT)
                + MOOD_FORMALITY.getOrDefault(mood, FORMALITY_DEFAULT)) / 2.0;
    }

    // ── 기타 ──
    static final double PATTERN_PENALTY = 1.0;
    static final double RECENT_PENALTY = 0.5;

    // ── 느낌 (코디 만들기): 옷 종류 이름과 색으로 고른다 ──
    /** 느낌 1점의 무게. 날씨·색 점수보다 앞선다. */
    static final double STYLE_WEIGHT = 5.0;

    /** 어울리는 이름 +2, 어울리는 색 +1, 피할 이름 -3 */
    record Style(List<String> names, Set<String> colors, List<String> avoid) {
    }

    static final Map<String, Style> STYLES = Map.of(
            "PURE", new Style(List.of("블라우스", "원피스", "플리츠", "치마", "스커트"),
                    Set.of("WHITE", "CREAM", "BEIGE"), List.of("크롭", "나시", "미니")),
            "MATURE", new Style(List.of("블라우스", "원피스", "슬랙스", "롱", "코트", "자켓", "재킷"),
                    Set.of("BLACK", "NAVY", "BROWN", "BEIGE"), List.of("크롭", "나시", "미니", "후드", "멜빵")),
            "CUTE", new Style(List.of("크롭", "플리츠", "미니", "니트", "퍼", "후드", "멜빵"),
                    Set.of("WHITE", "CREAM"), List.of("슬랙스", "정장")),
            "NEAT", new Style(List.of("블라우스", "셔츠", "슬랙스", "자켓", "재킷", "코트"),
                    Set.of("BLACK", "NAVY", "GREY", "WHITE"), List.of("크롭", "나시", "미니")));

    // ── 사용자 선호 (D16) ──
    static final double FAVORITE_COLOR_BONUS = 0.7;
    static final double JEANS_PREFERENCE = 1.0;
}
