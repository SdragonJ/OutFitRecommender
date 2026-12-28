package com.outfit.service;

import com.outfit.domain.Category;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * AI 키 없이 앱 흐름만 확인할 때 쓰는 임시 구현 ({@code outfit.vision.provider=stub}, 기본값).
 * 실제 분석을 하지 않고 파일명 힌트 → 없으면 TOP 을 낮은 확신도로 제안한다. 사람 수는 항상 0.
 */
@Service
@ConditionalOnProperty(prefix = "outfit.vision", name = "provider", havingValue = "stub", matchIfMissing = true)
public class StubVisionService implements VisionService {

    private static final Logger log = LoggerFactory.getLogger(StubVisionService.class);

    @Override
    public Analysis analyze(Long userId, byte[] jpeg, int width, int height, String filename) {
        String name = filename == null ? "" : filename.toLowerCase();
        Category guess = Category.TOP;
        if (name.contains("pants") || name.contains("bottom") || name.contains("skirt") || name.contains("하의")) {
            guess = Category.BOTTOM;
        } else if (name.contains("coat") || name.contains("jacket") || name.contains("outer") || name.contains("아우터")) {
            guess = Category.OUTER;
        } else if (name.contains("shoe") || name.contains("sneaker") || name.contains("신발")) {
            guess = Category.SHOES;
        }
        log.debug("[stub-vision] file={} → {} (0.50)", name, guess);
        return new Analysis(0, List.of(new Item(guess, null, null, null, null, null, null, 0.50, null)));
    }
}
