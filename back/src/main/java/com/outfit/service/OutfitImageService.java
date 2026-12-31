package com.outfit.service;

import com.outfit.domain.Category;
import com.outfit.domain.Clothes;
import com.outfit.domain.Target;
import com.outfit.domain.RecommendationItem;
import com.outfit.dto.RecommendationDtos;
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
import java.nio.charset.StandardCharsets;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.zip.CRC32;
import java.util.stream.Collectors;

/** 추천 코디를 고정 캐릭터에 입힌 실사풍 이미지 (D19). 같은 캐릭터+옷 조합은 저장해 둔 것을 돌려준다. */
@Service
public class OutfitImageService {

    private static final Logger log = LoggerFactory.getLogger(OutfitImageService.class);

    /** 원피스는 '상의'라고 하면 아래에 기본 반바지가 남는다. */
    private static final String DRESS_PART = "a one-piece dress that covers both the upper and lower body; "
            + "replace the shorts of Image 1 with its skirt and do not add trousers, shorts or a separate skirt";

    private static final Map<Category, String> PART = Map.of(
            Category.TOP, "the top (upper-body garment)",
            Category.BOTTOM, "the bottom (trousers, shorts or skirt)",
            Category.OUTER, "the outer layer, worn over the top",
            Category.SHOES, "the pair of shoes");

    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("yyyy.MM.dd");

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
        requireCharacter(character);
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
        List<Clothes> clothes = items.stream()
                .map(i -> clothesRepo.findById(i.getClothesId())
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "지워진 옷이 있어요.")))
                .toList();
        return dress(userId, clothes, character, false);
    }

    /** 추천 결과에서 직접 벗기거나 바꾼 조합. 같은 조합이면 저장해 둔 이미지를 돌려준다.
     *  cachedOnly 면 새로 만들지 않고, 저장해 둔 것이 없을 때 빈 문자열을 돌려준다 (비용 없음). */
    public String imageForClothes(Long userId, List<Long> clothesIds, String character, boolean cachedOnly) {
        requireCharacter(character);
        List<Clothes> clothes = clothesRepo.findAllById(clothesIds).stream()
                .filter(c -> c.getUserId().equals(userId) && c.getCategory() != null)
                .sorted(Comparator.comparing(Clothes::getCategory))
                .toList();
        if (clothes.isEmpty() || clothes.size() != clothesIds.size()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "옷을 찾을 수 없어요.");
        }
        return dress(userId, clothes, character, cachedOnly);
    }

    private static void requireCharacter(String character) {
        if (!List.of("A", "B", "C", "D").contains(character)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "없는 캐릭터예요.");
        }
    }

    private String dress(Long userId, List<Clothes> clothes, String character, boolean cachedOnly) {
        Target gender = "B".equals(character) || "D".equals(character) ? Target.MALE : Target.FEMALE;
        if (!clothes.stream().allMatch(c -> c.getTarget().fits(gender))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "선택한 캐릭터의 성별에 맞지 않는 옷이 있어요.");
        }
        String combo = clothes.stream()
                .map(c -> String.valueOf(c.getId()))
                .collect(Collectors.joining(","));
        // 여자 캐릭터는 머리를 묶은 바탕에 입히고, 머리는 앱에서 겹친다. 바탕 그림이 없으면 예전처럼 만든다.
        byte[] bun = CharacterAssets.hasHairLayer(character) ? CharacterAssets.readBun(character) : null;
        byte[] model = bun != null ? bun : characterImage(character);
        String key = version(character, model) + ":" + combo;

        // 같은 코디를 동시에 두 번 만들어 비용이 두 번 나가지 않게 막는다.
        synchronized (locks.computeIfAbsent(userId + "/" + key, k -> new Object())) {
            List<String> cached = jdbc.queryForList(
                    "SELECT image_url FROM outfit_image WHERE user_id = ? AND cache_key = ?",
                    String.class, userId, key);
            if (!cached.isEmpty()) {
                return cached.get(0);
            }
            // 지시문·기본 그림이 같은 계절에 만들어 둔 것이 있으면 다시 만들지 않는다. 머리 겹치기용을 먼저 쓴다.
            List<String> otherHair = jdbc.queryForList(
                    "SELECT image_url FROM outfit_image WHERE user_id = ? AND cache_key LIKE ? ORDER BY image_url LIKE '%/bun-%' DESC, created_at DESC LIMIT 1",
                    String.class, userId, anyHair(character) + ":" + combo);
            if (!otherHair.isEmpty()) {
                return otherHair.get(0);
            }
            if (cachedOnly) {
                return "";
            }

            List<byte[]> inputs = new ArrayList<>();
            inputs.add(model);

            StringBuilder prompt = new StringBuilder("Image 1 is the character. ");

            for (Clothes c : clothes) {
                inputs.add(garmentPhoto(c));
                prompt.append("Image ").append(inputs.size()).append(" shows ")
                        .append(c.getCategory() == Category.TOP && OutfitScorer.isDress(c) ? DRESS_PART : PART.get(c.getCategory()))
                        .append(". ");
            }

            // 지시문은 캐릭터별 파일(resources/prompts/character-*.txt)에서 읽는다
            prompt.append(filePrompt(character)).append(' ');
            if (bun != null) {
                prompt.append("Keep the hair exactly as in Image 1: tied back tightly in a small bun, "
                        + "with no bangs and no loose hair. ");
            }


            if (clothes.stream().noneMatch(c -> c.getCategory() == Category.SHOES)) {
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
            // 파일 이름의 bun-캐릭터-계절 을 보고 앱이 머리를 겹친다
            String url = bun != null
                    ? storage.store(result, "bun-" + character + "-" + CharacterAssets.season() + "-", "jpg")
                    : storage.store(result, "jpg");
            jdbc.update("INSERT INTO outfit_image (user_id, cache_key, image_url) VALUES (?, ?, ?)", userId, key, url);
            return url;
        }
    }

    /** 코디 보관함: 이 캐릭터로 만들어 둔 착용 이미지 전부 (최신 것부터). */
    public List<RecommendationDtos.SavedOutfit> saved(Long userId, String character, boolean today) {
        requireCharacter(character);
        return jdbc.query(
                "SELECT cache_key, image_url, created_at FROM outfit_image WHERE user_id = ? AND cache_key LIKE ? "
                        + (today ? "AND created_at >= CURDATE() " : "") + "ORDER BY created_at DESC",
                (rs, n) -> {
                    String[] key = rs.getString("cache_key").split(":", 2);
                    String[] version = key[0].split("-"); // 캐릭터-기본값-계절-계절값
                    return new RecommendationDtos.SavedOutfit(rs.getString("image_url"),
                            rs.getTimestamp("created_at").toLocalDateTime().format(DATE),
                            version.length == 4 ? version[2] : null,
                            Arrays.stream(key[1].split(",")).map(Long::valueOf).toList());
                },
                userId, character + "-%");
    }

    /** 보관함에서 고른 착용 이미지를 지운다. 그 조합의 이미지가 더 없으면 좋아요와 메시지도 지운다. */
    public void deleteSaved(Long userId, List<String> imageUrls) {
        for (String url : imageUrls) {
            List<String> keys = jdbc.queryForList(
                    "SELECT cache_key FROM outfit_image WHERE user_id = ? AND image_url = ?", String.class, userId, url);
            if (keys.isEmpty()) {
                continue; // 내 것이 아니거나 이미 지운 것
            }
            jdbc.update("DELETE FROM outfit_image WHERE user_id = ? AND image_url = ?", userId, url);
            try {
                storage.delete(url);
            } catch (RuntimeException e) {
                log.warn("착용 이미지 파일 삭제 실패 {}: {}", url, e.toString());
            }
            for (String key : keys) {
                forgetIfGone(userId, key.substring(0, 1), comboOf(key));
            }
        }
    }

    private void forgetIfGone(Long userId, String character, String combo) {
        boolean left = jdbc.queryForList("SELECT cache_key FROM outfit_image WHERE user_id = ? AND cache_key LIKE ?",
                        String.class, userId, character + "-%").stream()
                .anyMatch(key -> comboOf(key).equals(combo));
        if (!left) {
            jdbc.update("DELETE FROM outfit_like WHERE user_id = ? AND character_id = ? AND clothes_ids = ?",
                    userId, character, combo);
            jdbc.update("DELETE FROM outfit_memo WHERE user_id = ? AND character_id = ? AND clothes_ids = ?",
                    userId, character, combo);
        }
    }

    /** 캐시 키의 옷 id 목록을 좋아요·메시지와 같은 모양(오름차순)으로. */
    private static String comboOf(String cacheKey) {
        return OutfitScorer.comboKey(Arrays.stream(cacheKey.split(":", 2)[1].split(",")).map(Long::valueOf).toList());
    }

    /** 지금 계절·기본 그림으로 바로 보여 줄 수 있는 조합들 ({@link OutfitScorer#comboKey}). */
    Set<String> savedCombos(Long userId, String character) {
        if (!List.of("A", "B", "C", "D").contains(character)) {
            return Set.of();
        }
        return jdbc.queryForList("SELECT cache_key FROM outfit_image WHERE user_id = ? AND cache_key LIKE ?",
                        String.class, userId, anyHair(character) + ":%").stream()
                .map(key -> OutfitScorer.comboKey(
                        Arrays.stream(key.split(":", 2)[1].split(",")).map(Long::valueOf).toList()))
                .collect(Collectors.toSet());
    }

    /** 이 캐릭터로 가장 최근에 만든 착용 이미지. 없으면 null. */
    public String latest(Long userId, String character) {
        List<String> urls = jdbc.queryForList(
                "SELECT image_url FROM outfit_image WHERE user_id = ? AND cache_key LIKE ? ORDER BY created_at DESC LIMIT 1",
                String.class, userId, latestPrefix(character));
        return urls.isEmpty() ? null : urls.get(0);
    }

    /** 그 옷이 들어간 착용 이미지를 지운다 (옷의 참고 이미지가 바뀌었을 때). */
    void forget(Long userId, Long clothesId) {
        String where = " FROM outfit_image WHERE user_id = ? "
                + "AND CONCAT(',', SUBSTRING_INDEX(cache_key, ':', -1), ',') LIKE ?";
        deleteUnliked(userId, where, userId, "%," + clothesId + ",%");
    }

    /** 조건에 맞는 착용 이미지를 지운다. 좋아요한 코디의 것은 저장해 둔 모습 그대로 남긴다. */
    private void deleteUnliked(Long userId, String where, Object... args) {
        Set<String> liked = jdbc.queryForList(
                        "SELECT CONCAT(character_id, ':', clothes_ids) FROM outfit_like WHERE user_id = ?",
                        String.class, userId).stream()
                .collect(Collectors.toSet());
        for (Map<String, Object> row : jdbc.queryForList("SELECT cache_key, image_url" + where, args)) {
            String cacheKey = (String) row.get("cache_key");
            String[] key = cacheKey.split(":", 2);
            String combo = OutfitScorer.comboKey(Arrays.stream(key[1].split(",")).map(Long::valueOf).toList());
            if (liked.contains(key[0].substring(0, 1) + ":" + combo)) {
                continue;
            }
            jdbc.update("DELETE FROM outfit_image WHERE user_id = ? AND cache_key = ?", userId, cacheKey);
            String url = (String) row.get("image_url");
            try {
                storage.delete(url);
            } catch (RuntimeException e) {
                log.warn("착용 이미지 파일 삭제 실패 {}: {}", url, e.toString());
            }
        }
    }

    /** 옷만 만든 이미지가 있으면 그것을, 없으면 사진에서 그 옷 부분만 잘라 보낸다. */
    private byte[] garmentPhoto(Clothes c) {
        if (c.getCutoutUrl() != null) {
            // 투명 부분은 fit 이 흰색으로 채운다
            return images.toJpeg(images.fit(images.read(storage.load(c.getCutoutUrl())), 1024));
        }
        BufferedImage full = images.read(storage.load(c.getImageUrl()));
        BufferedImage piece = c.getPhotoBox() == null ? null
                : images.cropOrNull(full, PhotoBox.toPixels(c.getPhotoBox(), full.getWidth(), full.getHeight()));
        return images.toJpeg(piece != null ? piece : full);
    }

    private static String latestPrefix(String character) {
        return anyHair(List.of("B", "C", "D").contains(character) ? character : "A") + ":%";
    }

    /** 캐릭터-기본값-계절-계절값. 계절이 바뀌어도 다른 계절에 만든 착용 이미지는 남겨 두고 내년에 다시 쓴다. */
    private static String version(String character, byte[] model) {
        return baseVersion(character) + "-" + CharacterAssets.season() + "-" + hash(model);
    }

    /** 지시문·기본 그림·계절은 같고 머리만 다른 것까지 찾는 LIKE 패턴. */
    private static String anyHair(String character) {
        return baseVersion(character) + "-" + CharacterAssets.season() + "-%";
    }

    /** 기본 그림이나 지시문 파일이 바뀌면 값이 달라진다. */
    private static String baseVersion(String character) {
        byte[] base = CharacterAssets.read("characters/" + character + ".jpg");
        return character + "-" + hash(filePrompt(character).getBytes(StandardCharsets.UTF_8),
                base != null ? base : new byte[0]);
    }

    private static String hash(byte[]... parts) {
        CRC32 crc = new CRC32();
        for (byte[] part : parts) {
            crc.update(part);
        }
        return Long.toHexString(crc.getValue());
    }

    /** 지시문 파일 내용. '#' 으로 시작하는 줄은 뺀다. */
    private static String filePrompt(String character) {
        byte[] file = CharacterAssets.read("prompts/character-" + character + ".txt");
        if (file == null) {
            throw new IllegalStateException("지시문 파일이 없음: " + character);
        }
        return new String(file, StandardCharsets.UTF_8).lines()
                .map(String::strip)
                .filter(line -> !line.isEmpty() && !line.startsWith("#") && !line.startsWith("\uFEFF#"))
                .collect(Collectors.joining(" "));
    }

    private static byte[] characterImage(String character) {
        byte[] image = CharacterAssets.readCharacter(character);
        if (image == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "캐릭터 그림이 없어요: characters/" + character + ".jpg");
        }
        return image;
    }
}
