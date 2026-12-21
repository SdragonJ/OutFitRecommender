package com.outfit.service;

import com.outfit.config.OutfitProperties;
import com.outfit.domain.Category;
import com.outfit.domain.Clothes;
import com.outfit.dto.ClothesDtos.ClothesPatchRequest;
import com.outfit.repository.ClothesRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.awt.image.BufferedImage;
import java.io.IOException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;

@Service
public class ClothesService {

    private static final Logger log = LoggerFactory.getLogger(ClothesService.class);

    private final ClothesRepository clothesRepo;
    private final StorageService storage;
    private final VisionService vision;
    private final ImageProcessor images;
    private final OutfitProperties props;

    public ClothesService(ClothesRepository clothesRepo, StorageService storage, VisionService vision,
                          ImageProcessor images, OutfitProperties props) {
        this.clothesRepo = clothesRepo;
        this.storage = storage;
        this.vision = vision;
        this.images = images;
        this.props = props;
    }

    /**
     * 옷 사진 등록 (FEATURE_SPEC §2): 사진 → AI 분석 → 옷별로 (필요하면 잘라서) 저장. 전부 "미확정(confirmed=N)".
     * <ul>
     *   <li>사람이 2명 이상이면 거절(422) — 한 명만 나오거나 옷만 찍은 사진을 올리게 한다.</li>
     *   <li>옷이 여러 벌(예: 상의+하의)이거나 입은 사진이면 옷마다 잘라서 각각 한 건으로 저장한다.</li>
     *   <li>종류·색은 AI 제안값으로 미리 채우고, 최종 확정은 앱 확인 화면에서 PATCH 로 한다.</li>
     * </ul>
     * 외부 AI 호출 중에 DB 트랜잭션을 잡고 있지 않도록 이 메서드는 트랜잭션을 걸지 않는다.
     * category 가 함께 오고 옷이 1벌뿐이면 사용자가 바로 확정한 것으로 본다 (기존 API 호환).
     */
    public List<Clothes> register(Long userId, MultipartFile image, Category category, String color, String season) {
        if (image == null || image.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "이미지 파일이 비어 있습니다");
        }
        com.outfit.domain.Season parsedSeason = parseSeason(season);

        byte[] raw;
        try {
            raw = image.getBytes();
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "이미지를 읽지 못했어요.", e);
        }
        BufferedImage fitted = images.fit(images.read(raw), props.getVision().getMaxImageEdge());
        byte[] jpeg = images.toJpeg(fitted);

        VisionService.Analysis analysis = vision.analyze(
                userId, jpeg, fitted.getWidth(), fitted.getHeight(), image.getOriginalFilename());

        if (analysis.peopleCount() >= 2) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "여러 사람이 나온 사진이에요. 한 명만 나온 사진이나 옷만 찍은 사진으로 다시 올려 주세요.");
        }
        if (analysis.items().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "사진에서 옷을 찾지 못했어요. 옷이 잘 보이는 사진으로 다시 올려 주세요.");
        }

        // 입은 사진이거나 옷이 여러 벌이면 옷마다 잘라서 저장, 아니면 (줄인) 사진 그대로 한 장.
        boolean crop = analysis.peopleCount() == 1 || analysis.items().size() > 1;
        boolean single = analysis.items().size() == 1;

        List<String> storedUrls = new ArrayList<>();
        List<Clothes> rows = new ArrayList<>();
        try {
            for (VisionService.Item item : analysis.items()) {
                BufferedImage piece = crop ? images.cropOrNull(fitted, item.box()) : null;
                byte[] bytes = (piece != null) ? images.toJpeg(piece) : jpeg;
                String url = storage.store(bytes, "jpg");
                storedUrls.add(url);

                Clothes c = new Clothes();
                c.setUserId(userId);
                c.setImageUrl(url);
                c.setAiCategory(item.category());
                c.setAiConfidence(BigDecimal.valueOf(item.confidence()).setScale(3, RoundingMode.HALF_UP));
                c.setColor(item.colorName());
                c.setConfirmed("N");
                if (single) {
                    // 사용자가 직접 보낸 값이 있으면 그것을 우선한다.
                    if (emptyToNull(color) != null) {
                        c.setColor(emptyToNull(color));
                    }
                    c.setSeason(parsedSeason);
                    if (category != null) {
                        c.setCategory(category);
                        c.setConfirmed("Y");
                    }
                }
                rows.add(c);
            }
            return clothesRepo.saveAll(rows);
        } catch (RuntimeException e) {
            storedUrls.forEach(storage::delete); // 저장 도중 실패하면 이미 만든 파일을 지운다
            log.warn("옷 등록 실패, 저장한 파일 {}개 정리: {}", storedUrls.size(), e.toString());
            throw e;
        }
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
