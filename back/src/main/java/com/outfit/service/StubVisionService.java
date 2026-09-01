package com.outfit.service;

import com.outfit.domain.Category;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

/**
 * Vision 벤더 확정 전까지 쓰는 임시 구현.
 * 실제 분류를 하지 않고 파일명 힌트 → 없으면 TOP 을 낮은 확신도로 제안한다.
 * "AI 제안 + 사용자 확정" 흐름을 앱에서 먼저 완성하기 위한 자리 채움.
 */
@Service
public class StubVisionService implements VisionService {

    private static final Logger log = LoggerFactory.getLogger(StubVisionService.class);

    @Override
    public Suggestion suggestCategory(MultipartFile image) {
        String name = image.getOriginalFilename() == null ? "" : image.getOriginalFilename().toLowerCase();
        Category guess = Category.TOP;
        if (name.contains("pants") || name.contains("bottom") || name.contains("skirt") || name.contains("하의")) {
            guess = Category.BOTTOM;
        } else if (name.contains("coat") || name.contains("jacket") || name.contains("outer") || name.contains("아우터")) {
            guess = Category.OUTER;
        } else if (name.contains("shoe") || name.contains("sneaker") || name.contains("신발")) {
            guess = Category.SHOES;
        }
        log.debug("[stub-vision] file={} → {} (0.50)", name, guess);
        return new Suggestion(guess, 0.50);
    }
}
