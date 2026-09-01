package com.outfit.service;

import com.outfit.domain.Category;
import org.springframework.web.multipart.MultipartFile;

/**
 * 옷 사진 → 카테고리 "제안" (확정 아님). 등록 시 1회만 호출.
 * 벤더(Google Vision / Rekognition 등)는 미정 — PROJECT_GOALS.md §5.
 */
public interface VisionService {

    record Suggestion(Category category, double confidence) {
    }

    Suggestion suggestCategory(MultipartFile image);
}
