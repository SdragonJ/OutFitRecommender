package com.outfit.service;

import com.anthropic.client.AnthropicClient;
import com.anthropic.client.okhttp.AnthropicOkHttpClient;
import com.anthropic.core.JsonValue;
import com.anthropic.models.messages.Base64ImageSource;
import com.anthropic.models.messages.ContentBlockParam;
import com.anthropic.models.messages.ImageBlockParam;
import com.anthropic.models.messages.Message;
import com.anthropic.models.messages.MessageCreateParams;
import com.anthropic.models.messages.OutputConfig;
import com.anthropic.models.messages.StopReason;
import com.anthropic.models.messages.TextBlockParam;
import com.outfit.config.OutfitProperties;
import com.outfit.domain.Category;
import com.outfit.domain.Clothes;
import com.outfit.repository.ClothesRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.awt.image.BufferedImage;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

/**
 * 옷 사진을 보고 캐릭터에 입힐 SVG 옷을 그린다 (D15). 옷 1벌당 한 번만 그려 DB 에 저장한다.
 * 좌표는 앱의 캐릭터({@code app/src/avatarParts.ts})와 맞춰야 한다.
 */
@Service
public class GarmentService {

    private static final Logger log = LoggerFactory.getLogger(GarmentService.class);

    private static final String SYSTEM = """
            You draw ONE garment from the photo as SVG for a paper-doll character. Front view, standing straight, \
            regardless of the pose in the photo. Canvas is 600x1060, mirror-symmetric around x=300. \
            Draw only the garment (no body, skin, hands, background, or held objects). Infer hidden parts.
            Keep the garment's real type, colors, pattern, neckline, sleeve or leg length, closure and details.
            Make it read as a real piece of clothing, not a flat colored shape. Draw its construction: collar \
            or waistband, ribbed cuffs and hem, seams, plackets, buttons, zippers, pockets, drawstrings, pleats \
            and belt loops as the photo shows them. Reproduce knit ribs, denim stitching, checks, stripes, \
            argyle and prints.
            Style: detailed cute anime cel shading, dark outline 4px (a darker tone of the fabric color), thinner \
            2px lines for seams and details, layered darker shade and lighter highlight shapes, natural fold \
            lines at elbows, waist and knees, round line joins. Do not use transform attributes or <use>; \
            give every shape its own coordinates, and prefer <path> over <line>.
            Draw exactly the target garment named in the request, in its own color. Other garments in the photo \
            may cover it or surround it: never take their color, pattern, collar or buttons. Where the target is \
            hidden and you cannot tell what it looks like, keep it plain and basic (solid color, simple round \
            neck, no decoration).
            Output only one <svg viewBox="0 0 600 1060"> element using only <g>, <path>, <circle>, <ellipse>, \
            <rect>, <line>. No text, no markdown fences.""";

    private static final String TOP_FIT = """
            Collar/neckline centred at x=300, neckline edge y=314-345. Shoulders from (216,340) to (384,340). \
            Armpit about (238,430)/(362,430). Waist sides x=236 and x=364; hem y=560-585.
            The left arm is the polygon (250,345) (204,396) (159,564) (193,569) (236,430) (254,370), mirrored on \
            the right. A long sleeve must completely cover it down to a cuff at y=565-590 between x=148 and x=198; \
            a short sleeve ends around y=440 between x=188 and x=240. Sleeves must join the torso with no gap.""";

    private static final Map<Category, String> FIT = Map.of(
            Category.TOP, "Draw only the upper-body garment (shirt, t-shirt, knit...) worn or shown.\n" + TOP_FIT,
            Category.OUTER, "Draw only the outer layer (jacket, coat, cardigan). It is worn over a top, so make it "
                    + "slightly wider (about 8px each side); a long coat may reach y=800.\n" + TOP_FIT,
            Category.BOTTOM, """
                    Draw only the trousers or skirt. Waistband at y=540 from x=236 to x=364. Crotch at (300,632).
                    The legs are x=250-284 (left) and x=316-350 (right) from y=600 to y=912. Long trousers must \
                    completely cover them and end at y=915 (left leg x=240-286, right leg x=314-360). \
                    Shorts or skirts end around y=700.""",
            Category.SHOES, """
                    Draw only the pair of shoes, front view, toes pointing slightly outward. Left shoe inside \
                    x=208-290, y=902-958; right shoe is its mirror image.""");

    private static final String DRESS_FIT = """
            Draw only the one-piece dress, from the neckline down to its hem (y=700-850). The skirt part must \
            stay between x=214 and x=386. If the dress is sleeveless or short-sleeved, draw it that way.
            """ + TOP_FIT.replace("hem y=560-585", "waist y=540");

    private final ClothesRepository clothesRepo;
    private final StorageService storage;
    private final AiUsageService usage;
    private final OutfitProperties props;
    private final ImageProcessor images;
    private final Map<Long, Object> locks = new ConcurrentHashMap<>();

    private volatile AnthropicClient client;

    public GarmentService(ClothesRepository clothesRepo, StorageService storage, AiUsageService usage,
                          OutfitProperties props, ImageProcessor images) {
        this.images = images;
        this.clothesRepo = clothesRepo;
        this.storage = storage;
        this.usage = usage;
        this.props = props;
    }

    /** 저장된 그림이 있으면 그대로, 없으면 그려서 저장하고 돌려준다. */
    public String garmentFor(Long userId, Long clothesId) {
        // 같은 옷을 동시에 두 번 그려 비용이 두 번 나가지 않게 막는다.
        synchronized (locks.computeIfAbsent(clothesId, k -> new Object())) {
            Clothes c = clothesRepo.findById(clothesId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "옷을 찾을 수 없습니다"));
            if (!c.getUserId().equals(userId)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "내 옷이 아닙니다");
            }
            if (c.getGarmentSvg() != null) {
                return c.getGarmentSvg();
            }
            Category category = c.getCategory() != null ? c.getCategory() : c.getAiCategory();
            if (category == null) {
                throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "옷 종류를 먼저 확정해 주세요.");
            }
            if (!"claude".equals(props.getVision().getProvider())) {
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "옷 그림 기능이 꺼져 있어요.");
            }
            byte[] photo = storage.load(c.getImageUrl());
            if (c.getPhotoBox() != null) {
                // 저장은 원본 그대로지만, 그릴 때는 그 옷 부분만 보여 줘야 정확하다 (메모리에서만 자름).
                BufferedImage full = images.read(photo);
                BufferedImage piece = images.cropOrNull(full,
                        PhotoBox.toPixels(c.getPhotoBox(), full.getWidth(), full.getHeight()));
                if (piece != null) {
                    photo = images.toJpeg(piece);
                }
            }
            byte[] input = photo;
            usage.consume(userId); // 사진 분석과 같은 하루 한도를 쓴다
            try {
                c.setGarmentSvg(draw(input, category, c));
            } catch (RuntimeException e) {
                usage.refund(userId);
                log.warn("옷 그림 생성 실패 clothes={}: {}", clothesId, e.toString());
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "옷 그림을 만들지 못했어요.", e);
            }
            return clothesRepo.save(c).getGarmentSvg();
        }
    }

    private static String request(Category category, Clothes c) {
        boolean dress = category == Category.TOP && OutfitScorer.isDress(c);
        return "Target garment: " + (c.getSubType() == null ? category.name() : c.getSubType())
                + (c.getColor() == null ? "" : ", color " + c.getColor()) + ".\n"
                + (dress ? DRESS_FIT : FIT.get(category));
    }

    private String draw(byte[] photo, Category category, Clothes c) {
        MessageCreateParams params = MessageCreateParams.builder()
                .model(props.getVision().getGarmentModel())
                .maxTokens(16000L)
                .system(SYSTEM)
                .outputConfig(OutputConfig.builder().effort(OutputConfig.Effort.MEDIUM).build())
                // 안전 분류기가 거절하면 서버가 대체 모델로 다시 시도한다.
                .putAdditionalHeader("anthropic-beta", "server-side-fallback-2026-07-01")
                .putAdditionalBodyProperty("fallbacks", JsonValue.from("default"))
                .addUserMessageOfContentBlockParams(List.of(
                        ContentBlockParam.ofImage(ImageBlockParam.builder()
                                .source(Base64ImageSource.builder()
                                        .mediaType(mediaType(photo))
                                        .data(Base64.getEncoder().encodeToString(photo))
                                        .build())
                                .build()),
                        ContentBlockParam.ofText(TextBlockParam.builder().text(request(category, c)).build())))
                .build();
        Message response = client().messages().create(params);
        if (!response.stopReason().equals(Optional.of(StopReason.END_TURN))) {
            throw new IllegalStateException("그림이 끝까지 생성되지 않음: " + response.stopReason());
        }
        String text = response.content().stream()
                .flatMap(block -> block.text().stream())
                .map(block -> block.text())
                .collect(Collectors.joining());
        log.debug("[garment] category={} in={} out={} tokens", category,
                response.usage().inputTokens(), response.usage().outputTokens());
        return SvgSanitizer.sanitize(text);
    }

    private static Base64ImageSource.MediaType mediaType(byte[] b) {
        return b.length > 1 && (b[0] & 0xff) == 0x89 && b[1] == 'P'
                ? Base64ImageSource.MediaType.IMAGE_PNG
                : Base64ImageSource.MediaType.IMAGE_JPEG;
    }

    private AnthropicClient client() {
        AnthropicClient c = client;
        if (c == null) {
            synchronized (this) {
                c = client;
                if (c == null) {
                    String key = props.getVision().getApiKey();
                    c = (key == null || key.isBlank() || "CHANGE_ME".equals(key))
                            ? AnthropicOkHttpClient.fromEnv()
                            : AnthropicOkHttpClient.builder().apiKey(key).build();
                    client = c;
                }
            }
        }
        return c;
    }
}
