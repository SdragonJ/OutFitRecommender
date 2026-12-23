package com.outfit.service;

import com.outfit.domain.Category;
import com.outfit.domain.Clothes;
import com.outfit.domain.RecommendationItem;
import com.outfit.repository.ClothesRepository;
import com.outfit.repository.RecommendationItemRepository;
import com.outfit.repository.RecommendationRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.awt.image.BufferedImage;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

/** 추천 코디를 고정 캐릭터에 입힌 실사풍 이미지 (D19). 같은 캐릭터+옷 조합은 저장해 둔 것을 돌려준다. */
@Service
public class OutfitImageService {

    private static final Logger log = LoggerFactory.getLogger(OutfitImageService.class);

    private static final Map<Category, String> PART = Map.of(
            Category.TOP, "the top (upper-body garment)",
            Category.BOTTOM, "the bottom (trousers, shorts or skirt)",
            Category.OUTER, "the outer layer, worn over the top",
            Category.SHOES, "the pair of shoes");

    /** 캐릭터 그림을 바꾸면 올린다. 예전 그림으로 만든 착용 이미지를 다시 쓰지 않게 된다. */
    private static final String MODEL_VERSION = "10";

    private final RecommendationRepository recoRepo;
    private final RecommendationItemRepository itemRepo;
    private final ClothesRepository clothesRepo;
    private final StorageService storage;
    private final ImageProcessor images;
    private final ImageGenerator generator;
    private final AiUsageService usage;
    private final JdbcTemplate jdbc;
    private final Map<String, Object> locks = new ConcurrentHashMap<>();

    public OutfitImageService(RecommendationRepository recoRepo, RecommendationItemRepository itemRepo,
                              ClothesRepository clothesRepo, StorageService storage, ImageProcessor images,
                              ImageGenerator generator, AiUsageService usage, JdbcTemplate jdbc) {
        this.recoRepo = recoRepo;
        this.itemRepo = itemRepo;
        this.clothesRepo = clothesRepo;
        this.storage = storage;
        this.images = images;
        this.generator = generator;
        this.usage = usage;
        this.jdbc = jdbc;
    }

    public String imageFor(Long userId, Long recommendationId, int setNo, String character) {
        if (!"A".equals(character) && !"B".equals(character)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "캐릭터는 A 또는 B 예요.");
        }
        recoRepo.findById(recommendationId)
                .filter(r -> r.getUserId().equals(userId))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "추천을 찾을 수 없어요."));
        List<RecommendationItem> items = itemRepo.findByRecommendationIdOrderBySetNoAscSlotAsc(recommendationId)
                .stream()
                .filter(i -> i.getSetNo() == setNo)
                .sorted(Comparator.comparing(RecommendationItem::getSlot))
                .toList();
        if (items.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "코디를 찾을 수 없어요.");
        }
        String key = character + MODEL_VERSION + ":" + items.stream()
                .map(i -> String.valueOf(i.getClothesId()))
                .collect(Collectors.joining(","));

        // 같은 코디를 동시에 두 번 만들어 비용이 두 번 나가지 않게 막는다.
        synchronized (locks.computeIfAbsent(userId + "/" + key, k -> new Object())) {
            List<String> cached = jdbc.queryForList(
                    "SELECT image_url FROM outfit_image WHERE user_id = ? AND cache_key = ?",
                    String.class, userId, key);
            if (!cached.isEmpty()) {
                return cached.get(0);
            }

            List<byte[]> inputs = new ArrayList<>();
            inputs.add(characterImage(character));

            StringBuilder prompt = new StringBuilder("Image 1 is the character. ");

            for (RecommendationItem item : items) {
                Clothes c = clothesRepo.findById(item.getClothesId())
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "지워진 옷이 있어요."));

                inputs.add(garmentPhoto(c));

                prompt.append("Image ").append(inputs.size()).append(" shows ")
                        .append(PART.get(item.getSlot())).append(". ");
            }

            prompt.append("Dress the adult character of Image 1 in these exact garments. "
                    // 1순위: 체형 유지하되 가슴 볼륨을 훨씬 확실하게 키움
                    + "HIGHEST PRIORITY, above every other instruction: keep the overall proportions of Image 1 "
                    + "(shoulders, slim waist, hips, arms, legs, height), EXCEPT make the chest/bust significantly larger, "
                    + "much fuller, and prominently curvy. "
                    // 2순위: 옷 입히기 및 핏(니트/아우터 구분 + 굴곡 강조)
                    + "Second priority: take from each garment image only the named piece; ignore any other clothing, shoes, "
                    + "person or text in it. "
                    + "For knitwear, sweaters, cardigans, and fitted tops, make them tightly cling and stretch smoothly "
                    + "across the body, strongly emphasizing the much larger bust volume, deep curve, and narrow waist underneath. "
                    + "For outerwear, jackets, and coats, contour them closely over the prominent, voluminous chest "
                    + "and tapered waist so the dramatic upper-body silhouette stays unmistakably visible, never boxy or flat. "
                    + "Keep the face, hairstyle, expression, skin tone, pose, camera framing and plain pink studio background. "
                    + "Preserve each garment's color, fabric texture, pattern, length and key design details. "
                    + "Full body from head to feet. No text, no watermark. ");


            if (items.stream().noneMatch(i -> i.getSlot() == Category.SHOES)) {
                prompt.append("No shoes image is given: use simple plain white sneakers. ");
            }

            usage.consume(userId);
            byte[] result;
            try {
                result = generator.generate(prompt.toString(), inputs);
            } catch (ResponseStatusException e) {
                usage.refund(userId);
                throw e;
            } catch (RuntimeException e) {
                usage.refund(userId);
                log.warn("착용 이미지 생성 실패 key={}: {}", key, e.toString());
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "착용 이미지를 만들지 못했어요.", e);
            }
            String url = storage.store(result, "jpg");
            jdbc.update("INSERT INTO outfit_image (user_id, cache_key, image_url) VALUES (?, ?, ?)", userId, key, url);
            return url;
        }
    }

    /** 이 캐릭터로 가장 최근에 만든 착용 이미지. 없으면 null. */
    public String latest(Long userId, String character) {
        List<String> urls = jdbc.queryForList(
                "SELECT image_url FROM outfit_image WHERE user_id = ? AND cache_key LIKE ? ORDER BY created_at DESC LIMIT 1",
                String.class, userId, ("B".equals(character) ? "B" : "A") + MODEL_VERSION + ":%");
        return urls.isEmpty() ? null : urls.get(0);
    }

    /** 사진에서 그 옷 부분만 잘라 보낸다 (다른 옷이 섞이지 않게). */
    private byte[] garmentPhoto(Clothes c) {
        BufferedImage full = images.read(storage.load(c.getImageUrl()));
        BufferedImage piece = c.getPhotoBox() == null ? null
                : images.cropOrNull(full, PhotoBox.toPixels(c.getPhotoBox(), full.getWidth(), full.getHeight()));
        return images.toJpeg(piece != null ? piece : full);
    }

    private static byte[] characterImage(String character) {
        try (InputStream in = OutfitImageService.class.getResourceAsStream("/characters/" + character + ".jpg")) {
            if (in == null) {
                throw new IllegalStateException("캐릭터 이미지가 없음: " + character);
            }
            return in.readAllBytes();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
