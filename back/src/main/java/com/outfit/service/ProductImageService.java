package com.outfit.service;

import com.outfit.domain.Category;
import com.outfit.domain.Clothes;
import com.outfit.repository.ClothesRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.List;
import java.util.Map;

/**
 * 등록한 사진에서 그 옷 하나만 상품 사진처럼 새로 만든다 (clothes.cutout_url, 투명 PNG).
 * 사용자가 확인한 이 이미지를 화면에 보여 주고, 착용 이미지를 만들 때도 원본 대신 보낸다.
 */
@Service
public class ProductImageService {

    private static final Logger log = LoggerFactory.getLogger(ProductImageService.class);

    private static final Map<Category, String> KIND = Map.of(
            Category.TOP, "top (upper-body garment or one-piece dress)",
            Category.BOTTOM, "bottom (trousers, shorts or skirt)",
            Category.OUTER, "outer layer (coat, jacket or cardigan)",
            Category.SHOES, "pair of shoes");

    private final ClothesRepository clothesRepo;
    private final StorageService storage;
    private final ImageProcessor images;
    private final ImageGenerator generator;
    private final AiUsageService usage;
    private final OutfitImageService outfits;

    public ProductImageService(ClothesRepository clothesRepo, StorageService storage, ImageProcessor images,
                               ImageGenerator generator, AiUsageService usage, OutfitImageService outfits) {
        this.clothesRepo = clothesRepo;
        this.storage = storage;
        this.images = images;
        this.generator = generator;
        this.usage = usage;
        this.outfits = outfits;
    }

    /** 새로 만들어 저장한다(비용 발생). 이미 있으면 바꾼다. */
    public String create(Long userId, Long clothesId) {
        Clothes c = owned(userId, clothesId);
        Category category = c.getCategory() != null ? c.getCategory() : c.getAiCategory();
        if (category == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "옷 종류를 먼저 골라 주세요.");
        }
        BufferedImage full = images.read(storage.load(c.getImageUrl()));
        BufferedImage piece = c.getPhotoBox() == null ? null
                : images.cropOrNull(full, PhotoBox.toPixels(c.getPhotoBox(), full.getWidth(), full.getHeight()));

        // 초록빛 옷은 초록 배경에서 지워지므로 자홍색 배경을 쓴다
        String key = "KHAKI".equals(c.getColor()) ? "pure magenta (#FF00FF)" : "pure chroma green (#00FF00)";
        String name = (c.getColor() == null ? "" : c.getColor().toLowerCase().replace('_', ' ') + " ")
                + (c.getSubType() == null ? "" : "\"" + c.getSubType() + "\" (Korean name) ");
        String prompt = "Create a detailed, photorealistic e-commerce product image of exactly one item from the photo: "
                + "the " + name + KIND.get(category) + ". "
                + "Show only this item, front view, whole item visible and not cropped, no person, no mannequin, no hanger. "
                + "Do not include any other clothing, tights, underwear, accessories or text seen in the photo. "
                + "Keep its real material, texture, pattern, stitching and details; complete hidden parts naturally. "
                + "Render sheer fabric so the background does not show through it. "
                + "Background: one flat solid " + key + " with no shadow and no gradient.";

        usage.consume(userId);
        byte[] result;
        try {
            result = generator.generate(prompt, List.of(images.toJpeg(piece != null ? piece : full)));
        } catch (ResponseStatusException e) {
            usage.refund(userId);
            throw e;
        } catch (RuntimeException e) {
            usage.refund(userId);
            log.warn("옷 이미지 생성 실패 id={}: {}", clothesId, e.toString());
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "옷 이미지를 만들지 못했어요.", e);
        }

        BufferedImage cut = ProductCutout.cutOrNull(images.read(result));
        String url = cut == null ? storage.store(result, "jpg") : storage.store(png(cut), "png");
        replace(userId, c, url);
        return url;
    }

    /** 만든 이미지를 쓰지 않고 원본 사진으로 되돌린다. */
    public void remove(Long userId, Long clothesId) {
        replace(userId, owned(userId, clothesId), null);
    }

    private void replace(Long userId, Clothes c, String url) {
        String old = c.getCutoutUrl();
        c.setCutoutUrl(url);
        clothesRepo.save(c);
        // 이 옷이 들어간 착용 이미지는 예전 참고 사진으로 만든 것이라 지운다
        outfits.forget(userId, c.getId());
        if (old != null) {
            storage.delete(old);
        }
    }

    private Clothes owned(Long userId, Long clothesId) {
        return clothesRepo.findById(clothesId)
                .filter(c -> c.getUserId().equals(userId))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "옷을 찾을 수 없어요."));
    }

    private static byte[] png(BufferedImage img) {
        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            ImageIO.write(img, "png", out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
