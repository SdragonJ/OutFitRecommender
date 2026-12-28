package com.outfit.service;

import com.outfit.domain.Category;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

class MergeShoesTest {

    private static VisionService.Item item(Category category, String color, int x1, int x2) {
        return new VisionService.Item(category, "스니커즈", color, null, null, null, null, 0.9,
                new VisionService.Box(x1, 10, x2, 50));
    }

    @Test
    void leftAndRightBecomeOnePair() {
        var merged = ClaudeVisionService.mergeShoes(List.of(
                item(Category.SHOES, "WHITE", 0, 40), item(Category.SHOES, "WHITE", 60, 100),
                item(Category.SHOES, "BLACK", 0, 40)));
        assertEquals(2, merged.size());
        assertEquals(new VisionService.Box(0, 10, 100, 50), merged.get(0).box());
    }
}
