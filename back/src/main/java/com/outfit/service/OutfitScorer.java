package com.outfit.service;

import com.outfit.domain.Category;
import com.outfit.domain.Clothes;
import com.outfit.domain.Pattern;
import com.outfit.dto.RecommendationDtos;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/** 옷장에서 가능한 조합에 점수를 매겨 좋은 순서로 고른다. DB·날씨 조회 없이 계산만 한다. */
final class OutfitScorer {

    /**
     * @param feelsLike 체감온도. 날씨를 모르면 null (두께·아우터는 달력으로 판단)
     * @param coldMonth 날씨를 모를 때 아우터를 넣을지
     * @param recent    최근 추천에 나온 옷 id
     * @param shown     이미 보여 준 상의+하의 조합 ({@link #pairKey})
     * @param prefs     사용자 선호. null 이면 기본값
     * @param saved     착용 이미지를 만들어 둔 조합 ({@link #comboKey})
     */
    record Context(String place, String mood, Integer feelsLike, boolean rain, boolean wideRange,
                   boolean coldMonth, Set<Long> recent, Set<String> shown,
                   RecommendationDtos.Prefs prefs, Set<String> saved, String style) {

        Context(String place, String mood, Integer feelsLike, boolean rain, boolean wideRange,
                boolean coldMonth, Set<Long> recent, Set<String> shown, RecommendationDtos.Prefs prefs) {
            this(place, mood, feelsLike, rain, wideRange, coldMonth, recent, shown, prefs, Set.of());
        }

        Context(String place, String mood, Integer feelsLike, boolean rain, boolean wideRange, boolean coldMonth,
                Set<Long> recent, Set<String> shown, RecommendationDtos.Prefs prefs, Set<String> saved) {
            this(place, mood, feelsLike, rain, wideRange, coldMonth, recent, shown, prefs, saved, null);
        }
    }

    private record Scored(Map<Category, Clothes> items, double score) {
    }

    private OutfitScorer() {
    }

    static List<Map<Category, Clothes>> recommend(List<Clothes> tops, List<Clothes> bottoms, List<Clothes> outers,
                                                  List<Clothes> shoes, Context ctx, int limit) {
        // 포멀한 자리에서는 청바지를 뺀다. 청바지밖에 없으면 그대로 둔다.
        if (ScoringRules.FORMAL_MOOD.equals(ctx.mood())) {
            List<Clothes> noJeans = bottoms.stream().filter(b -> !isJeans(b)).toList();
            if (!noJeans.isEmpty()) {
                bottoms = noJeans;
            }
        }

        ScoringRules.Band band = ctx.feelsLike() == null ? null : ScoringRules.band(ctx.feelsLike());
        List<Clothes> outerChoices = new ArrayList<>();
        if (band != null) {
            // 느낌을 골랐으면 두께로 미리 거르지 않는다 (점수에서만 감점). 거르면 그 느낌의 옷이 남지 않는다.
            if (ctx.style() == null) {
                tops = fitting(tops, band.topMin(), band.topMax());
            }
            boolean wanted = band.outer() == ScoringRules.Outer.REQUIRED
                    || (band.outer() == ScoringRules.Outer.OPTIONAL && ctx.wideRange());
            if (wanted) {
                outerChoices.addAll(fitting(outers, band.outerMin(), band.outerMax()));
            }
        } else if (ctx.coldMonth()) {
            outerChoices.addAll(outers);
        }
        if (outerChoices.isEmpty()) {
            outerChoices.add(null);
        }
        List<Clothes> shoeChoices = new ArrayList<>(shoes);
        if (shoeChoices.isEmpty()) {
            shoeChoices.add(null);
        }

        List<Scored> all = new ArrayList<>();
        for (Clothes top : tops) {
            // 원피스는 하의 없이 한 벌로 코디가 된다
            for (Clothes bottom : isDress(top) ? Collections.<Clothes>singletonList(null) : bottoms) {
                if (ctx.shown().contains(pairKey(top.getId(), bottom == null ? null : bottom.getId()))) {
                    continue;
                }
                for (Clothes outer : outerChoices) {
                    for (Clothes shoe : shoeChoices) {
                        Map<Category, Clothes> items = new EnumMap<>(Category.class);
                        items.put(Category.TOP, top);
                        if (bottom != null) {
                            items.put(Category.BOTTOM, bottom);
                        }
                        if (outer != null) {
                            items.put(Category.OUTER, outer);
                        }
                        if (shoe != null) {
                            items.put(Category.SHOES, shoe);
                        }
                        all.add(new Scored(items, score(items, ctx, band)));
                    }
                }
            }
        }
        all.sort(Comparator.comparingDouble(Scored::score).reversed());

        // 상의+하의가 같은 조합은 한 번만 보여 준다.
        List<Map<Category, Clothes>> picked = new ArrayList<>();
        for (Scored s : all) {
            boolean same = picked.stream().anyMatch(p -> p.get(Category.TOP) == s.items().get(Category.TOP)
                    && p.get(Category.BOTTOM) == s.items().get(Category.BOTTOM));
            if (!same) {
                picked.add(s.items());
                if (picked.size() == limit) {
                    break;
                }
            }
        }
        return picked;
    }

    /** 옷 순서와 상관없이 같은 조합이면 같은 값. */
    static String comboKey(List<Long> clothesIds) {
        return clothesIds.stream().sorted().map(String::valueOf).collect(Collectors.joining(","));
    }

    static String pairKey(Long topId, Long bottomId) {
        return topId + ":" + bottomId;
    }

    private static double score(Map<Category, Clothes> items, Context ctx, ScoringRules.Band band) {
        Clothes top = items.get(Category.TOP);
        Clothes bottom = items.get(Category.BOTTOM);

        int color = bottom == null ? ScoringRules.COLOR_DEFAULT
                : isJeans(bottom)
                ? (isDenimColor(top) ? ScoringRules.DENIM_ON_DENIM : ScoringRules.COLOR_DEFAULT)
                : ScoringRules.color(top.getColor(), bottom.getColor());
        double score = color * ScoringRules.COLOR_WEIGHT;

        double target = ScoringRules.targetFormality(ctx.place(), ctx.mood());
        double gap = items.values().stream()
                .mapToDouble(c -> Math.abs(orDefault(c.getFormality()) - target))
                .average().orElse(0);
        score += Math.max(0, ScoringRules.FORMALITY_MAX_SCORE - gap);

        if (band != null) {
            score -= ScoringRules.WARMTH_GAP_PENALTY * warmthGap(top, band.topMin(), band.topMax());
            Clothes outer = items.get(Category.OUTER);
            if (outer != null) {
                score -= ScoringRules.WARMTH_GAP_PENALTY * warmthGap(outer, band.outerMin(), band.outerMax());
            }
        }
        if (ctx.rain() && bottom != null && bottom.getColor() != null && ScoringRules.BRIGHT_BOTTOMS.contains(bottom.getColor())) {
            score -= ScoringRules.RAIN_BRIGHT_BOTTOM_PENALTY;
        }
        long patterned = items.values().stream()
                .filter(c -> c.getPattern() != null && c.getPattern() != Pattern.SOLID)
                .count();
        RecommendationDtos.Prefs prefs = ctx.prefs() == null ? RecommendationDtos.Prefs.DEFAULT : ctx.prefs();
        if ("SOLID".equals(prefs.pattern())) {
            score -= ScoringRules.PATTERN_PENALTY * patterned;
        } else if (!"ANY".equals(prefs.pattern()) && patterned >= 2) {
            score -= ScoringRules.PATTERN_PENALTY;
        }
        if (bottom != null && isJeans(bottom) && "MORE".equals(prefs.jeans())) {
            score += ScoringRules.JEANS_PREFERENCE;
        } else if (bottom != null && isJeans(bottom) && "LESS".equals(prefs.jeans())) {
            score -= ScoringRules.JEANS_PREFERENCE;
        }
        if (prefs.colors() != null) {
            score += ScoringRules.FAVORITE_COLOR_BONUS * items.values().stream()
                    .filter(c -> c.getColor() != null && prefs.colors().contains(c.getColor()))
                    .count();
        }
        ScoringRules.Style style = ctx.style() == null ? null : ScoringRules.STYLES.get(ctx.style());
        if (style != null) {
            score += ScoringRules.STYLE_WEIGHT * items.values().stream().mapToInt(c -> styleScore(c, style)).sum();
        }
        // 저장해 둔 조합은 우선한다. 방금 본 옷이어도 감점하지 않는다 (감점하면 저장분이 다시 안 나온다).
        if (ctx.saved().contains(comboKey(items.values().stream().map(Clothes::getId).toList()))) {
            score += ScoringRules.SAVED_BONUS;
        } else {
            score -= ScoringRules.RECENT_PENALTY * items.values().stream()
                    .filter(c -> ctx.recent().contains(c.getId()))
                    .count();
        }
        return score;
    }

    /** 원피스는 상의와 하의를 합친 한 벌이라 두 번 센다. */
    private static int styleScore(Clothes c, ScoringRules.Style style) {
        String name = c.getSubType() == null ? "" : c.getSubType();
        int score = style.names().stream().anyMatch(name::contains) ? 2 : 0;
        score += c.getColor() != null && style.colors().contains(c.getColor()) ? 1 : 0;
        score -= style.avoid().stream().anyMatch(name::contains) ? 3 : 0;
        return isDress(c) ? score * 2 : score;
    }

    /** 두께가 맞는 옷만. 하나도 없으면 전부 남기고 점수에서 감점한다. 두께를 모르면 맞는 것으로 본다. */
    private static List<Clothes> fitting(List<Clothes> clothes, int min, int max) {
        List<Clothes> fit = clothes.stream().filter(c -> warmthGap(c, min, max) == 0).toList();
        return fit.isEmpty() ? clothes : fit;
    }

    private static int warmthGap(Clothes c, int min, int max) {
        Integer w = c.getWarmth();
        if (w == null) {
            return 0;
        }
        return w < min ? min - w : Math.max(0, w - max);
    }

    static boolean isDress(Clothes c) {
        return c.getSubType() != null && c.getSubType().contains("원피스");
    }

    static boolean isJeans(Clothes c) {
        String name = c.getSubType() == null ? "" : c.getSubType();
        return isDenimColor(c) || name.contains("청바지") || name.contains("데님");
    }

    private static boolean isDenimColor(Clothes c) {
        return c.getColor() != null && ScoringRules.DENIM_COLORS.contains(c.getColor());
    }

    private static int orDefault(Integer formality) {
        return formality == null ? ScoringRules.FORMALITY_DEFAULT : formality;
    }
}
