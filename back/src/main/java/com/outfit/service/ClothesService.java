package com.outfit.service;

import com.outfit.domain.Category;
import com.outfit.domain.Clothes;
import com.outfit.dto.ClothesDtos.ClothesPatchRequest;
import com.outfit.repository.ClothesRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

@Service
public class ClothesService {

    private final ClothesRepository clothesRepo;
    private final StorageService storage;
    private final VisionService vision;

    public ClothesService(ClothesRepository clothesRepo, StorageService storage, VisionService vision) {
        this.clothesRepo = clothesRepo;
        this.storage = storage;
        this.vision = vision;
    }

    /**
     * 옷 등록: S3(현재는 local) 업로드 → Vision 카테고리 "제안" → clothes INSERT.
     * category 가 함께 오면 사용자가 바로 확정한 것으로 보고 confirmed='Y'.
     */
    @Transactional
    public Clothes upload(Long userId, MultipartFile image, Category category, String color, String season) {
        String url = storage.store(image);
        VisionService.Suggestion suggestion = vision.suggestCategory(image);

        Clothes c = new Clothes();
        c.setUserId(userId);
        c.setImageUrl(url);
        c.setColor(emptyToNull(color));
        c.setSeason(parseSeason(season));
        c.setAiCategory(suggestion.category());
        c.setAiConfidence(BigDecimal.valueOf(suggestion.confidence()).setScale(3, RoundingMode.HALF_UP));
        if (category != null) {
            c.setCategory(category);
            c.setConfirmed("Y");
        } else {
            c.setConfirmed("N");
        }
        return clothesRepo.save(c);
    }

    @Transactional(readOnly = true)
    public List<Clothes> list(Long userId, Category category) {
        return (category == null)
                ? clothesRepo.findByUserIdOrderByCreatedAtDesc(userId)
                : clothesRepo.findByUserIdAndCategoryOrderByCreatedAtDesc(userId, category);
    }

    /** 카테고리 확정 / 색상·계절 태그 수정. 넘어온 필드만 반영. */
    @Transactional
    public Clothes patch(Long userId, Long clothesId, ClothesPatchRequest req) {
        Clothes c = owned(userId, clothesId);
        if (req.category() != null) {
            c.setCategory(req.category());
            c.setConfirmed("Y");
        }
        if (req.color() != null) {
            c.setColor(emptyToNull(req.color()));
        }
        if (req.season() != null) {
            c.setSeason(req.season());
        }
        return c; // dirty checking flush
    }

    @Transactional
    public void delete(Long userId, Long clothesId) {
        Clothes c = owned(userId, clothesId);
        clothesRepo.delete(c);
        storage.delete(c.getImageUrl());
    }

    private Clothes owned(Long userId, Long clothesId) {
        Clothes c = clothesRepo.findById(clothesId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "옷을 찾을 수 없습니다"));
        if (!c.getUserId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "내 옷이 아닙니다");
        }
        return c;
    }

    private static String emptyToNull(String s) {
        return (s == null || s.isBlank()) ? null : s.trim();
    }

    private static com.outfit.domain.Season parseSeason(String s) {
        if (s == null || s.isBlank()) {
            return null;
        }
        try {
            return com.outfit.domain.Season.valueOf(s.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "잘못된 season 값: " + s);
        }
    }
}
