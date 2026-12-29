package com.outfit.service;

import com.outfit.config.OutfitProperties;
import com.outfit.domain.Category;
import com.outfit.domain.Clothes;
import com.outfit.dto.ClothesDtos.ClothesPatchRequest;
import com.outfit.repository.ClothesRepository;
import com.outfit.repository.RecommendationItemRepository;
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
import java.util.Arrays;
import java.util.List;

@Service
public class ClothesService {

    private static final Logger log = LoggerFactory.getLogger(ClothesService.class);

    private final ClothesRepository clothesRepo;
    private final RecommendationItemRepository itemRepo;
    private final StorageService storage;
    private final VisionService vision;
    private final ImageProcessor images;
    private final OutfitProperties props;

    public ClothesService(ClothesRepository clothesRepo, RecommendationItemRepository itemRepo, StorageService storage, VisionService vision,
                          ImageProcessor images, OutfitProperties props) {
        this.clothesRepo = clothesRepo;
        this.itemRepo = itemRepo;
        this.storage = storage;
        this.vision = vision;
        this.images = images;
        this.props = props;
    }

    /**
     * 옷 사진 등록 (FEATURE_SPEC §2): 사진 → AI 분석 → 원본 사진 + 옷별 위치 저장. 전부 "미확정(confirmed=N)".
     * <ul>
     *   <li>사람이 2명 이상이면 거절(422) — 한 명만 나오거나 옷만 찍은 사진을 올리게 한다.</li>
     *   <li>옷이 여러 벌(예: 상의+하의)이면 각각 한 건으로 저장하되 사진은 자르지 않고 함께 쓴다.</li>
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

        // 이미 등록한 사진이면 분석하지 않고 버린다 (비용이 들지 않고 옷이 두 벌이 되지 않게).
        if (alreadyRegistered(userId, jpeg)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "이미 등록한 사진이라 저장하지 않고 버렸어요.");
        }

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

        // 사진은 자르지 않고 그대로 한 장만 저장한다. 옷마다 사진 속 위치(photoBox)를 남긴다.
        boolean single = analysis.items().size() == 1;
        String url = storage.store(jpeg, "jpg");
        try {
            List<Clothes> rows = new ArrayList<>();
            for (VisionService.Item item : analysis.items()) {
                Clothes c = new Clothes();
                c.setUserId(userId);
                c.setImageUrl(url);
                c.setPhotoBox(PhotoBox.of(item.box(), fitted.getWidth(), fitted.getHeight()));
                c.setAiCategory(item.category());
                c.setAiConfidence(BigDecimal.valueOf(item.confidence()).setScale(3, RoundingMode.HALF_UP));
                c.setColor(item.colorName());
                c.setSubType(item.subType());
                c.setPattern(item.pattern());
                c.setWarmth(item.warmth());
                c.setFormality(item.formality());
                if (item.target() != null) {
                    c.setTarget(item.target());
                }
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
            storage.delete(url); // 저장 도중 실패하면 이미 만든 파일을 지운다
            log.warn("옷 등록 실패, 저장한 파일 정리: {}", e.toString());
            throw e;
        }
    }

    /** 내 옷이 쓰고 있는 사진 중에 똑같은 것이 있는지. 저장할 때와 같은 방식으로 바꾼 JPEG 끼리 비교한다. */
    private boolean alreadyRegistered(Long userId, byte[] jpeg) {
        return clothesRepo.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(Clothes::getImageUrl)
                .distinct()
                .anyMatch(url -> {
                    try {
                        return Arrays.equals(storage.load(url), jpeg);
                    } catch (RuntimeException e) {
                        return false; // 파일이 없는 옛 기록은 건너뛴다
                    }
                });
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
            Category before = c.getCategory() != null ? c.getCategory() : c.getAiCategory();
            if (before != req.category()) {
                c.setGarmentSvg(null); // 종류가 바뀌면 다시 그려야 한다
            }
            c.setCategory(req.category());
            c.setConfirmed("Y");
        }
        if (req.color() != null) {
            c.setColor(emptyToNull(req.color()));
        }
        if (req.subType() != null) {
            String subType = emptyToNull(req.subType());
            if (subType != null && subType.length() > 30) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "세부 종류는 30자까지예요.");
            }
            c.setSubType(subType);
        }
        if (req.pattern() != null) {
            c.setPattern(req.pattern());
        }
        if (req.warmth() != null) {
            c.setWarmth(level("warmth", req.warmth()));
        }
        if (req.formality() != null) {
            c.setFormality(level("formality", req.formality()));
        }
        if (req.season() != null) {
            c.setSeason(req.season());
        }
        if (req.target() != null) {
            c.setTarget(req.target());
        }
        return c; // dirty checking flush
    }

    @Transactional
    public void delete(Long userId, Long clothesId) {
        Clothes c = owned(userId, clothesId);
        // recommendation_item.clothes_id 가 clothes 를 참조(FK, CASCADE 없음) → 먼저 지워야 삭제가 된다.
        itemRepo.deleteByClothesId(clothesId);
        clothesRepo.delete(c);
        // 같은 사진에서 나온 다른 옷이 남아 있으면 사진은 지우지 않는다.
        if (!clothesRepo.existsByImageUrl(c.getImageUrl())) {
            storage.delete(c.getImageUrl());
        }
        if (c.getCutoutUrl() != null) {
            storage.delete(c.getCutoutUrl());
        }
    }

    private Clothes owned(Long userId, Long clothesId) {
        Clothes c = clothesRepo.findById(clothesId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "옷을 찾을 수 없습니다"));
        if (!c.getUserId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "내 옷이 아닙니다");
        }
        return c;
    }

    private static int level(String name, int v) {
        if (v < 1 || v > 5) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, name + " 는 1~5 여야 해요.");
        }
        return v;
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
