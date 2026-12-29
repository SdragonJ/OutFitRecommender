package com.outfit.service;

import com.anthropic.client.AnthropicClient;
import com.anthropic.client.okhttp.AnthropicOkHttpClient;
import com.anthropic.models.messages.Base64ImageSource;
import com.anthropic.models.messages.ContentBlockParam;
import com.anthropic.models.messages.ImageBlockParam;
import com.anthropic.models.messages.MessageCreateParams;
import com.anthropic.models.messages.StopReason;
import com.anthropic.models.messages.StructuredMessage;
import com.anthropic.models.messages.StructuredMessageCreateParams;
import com.anthropic.models.messages.TextBlockParam;
import com.fasterxml.jackson.annotation.JsonPropertyDescription;
import com.outfit.config.OutfitProperties;
import com.outfit.domain.Category;
import com.outfit.domain.Pattern;
import com.outfit.domain.Target;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;

/**
 * Claude API 로 옷 사진을 분석한다 (D3 확정, {@code outfit.vision.provider=claude}).
 * 사진 1장당 호출 1회. 구조화 출력(JSON 스키마)으로 받아서 파싱 실패 가능성을 없앤다.
 * 호출 전에 {@link AiUsageService} 로 하루 사용량 한도를 확인한다.
 */
@Service
@ConditionalOnProperty(prefix = "outfit.vision", name = "provider", havingValue = "claude")
public class ClaudeVisionService implements VisionService {

    private static final Logger log = LoggerFactory.getLogger(ClaudeVisionService.class);

    /** 앱 색 팔레트 (FEATURE_SPEC §5 / app/src/types.ts COLOR_LABEL 과 동일). */
    private static final Set<String> PALETTE = Set.of(
            "WHITE", "BLACK", "GREY", "BEIGE", "CREAM", "YELLOW_BEIGE",
            "BROWN", "KHAKI", "NAVY", "LIGHT_DENIM", "MID_DENIM");

    private static final String PROMPT = """
            You analyze one photo for a personal wardrobe app. The photo is either a person wearing clothes \
            or clothes laid out / hung without a person. The image is %d x %d pixels.

            Fill in the JSON:
            - peopleCount: how many real people are visible (face or body). 0 if only clothes are shown. \
            Mannequins, drawings and prints on clothes do not count.
            - items: every distinct wearable piece that is clearly visible. If a jacket is worn open over a shirt, \
            list both. Do not guess pieces you cannot see. Ignore accessories, bags, hats and socks.
              - List an inner layer only if enough of it shows to know its shape (roughly a third of its front or \
            more). If only a neckline, collar, hem or narrow strip shows under a coat or jacket, leave it out: \
            never invent the hidden part.
              - A dress (one-piece), or a top and skirt of the same fabric that read as one garment, is ONE item: \
            category TOP, subType 원피스, box covering the whole dress.
              - A cardigan or top with an attached or matching inner camisole is ONE item, not two.
              - category: TOP (shirt, t-shirt, knit, hoodie), BOTTOM (pants, jeans, skirt, shorts), \
            OUTER (jacket, coat, cardigan worn as a layer), or SHOES. A pair of shoes is ONE item: \
            never list the left and right shoe separately; its box covers both shoes.
              - subType: short Korean name such as 셔츠, 티셔츠, 니트, 후드티, 슬랙스, 청바지, 반바지, 치마, 자켓, 코트, 스니커즈, 구두.
              - colorName: the dominant color of that piece, exactly one of \
            WHITE, BLACK, GREY, BEIGE, CREAM, YELLOW_BEIGE, BROWN, KHAKI, NAVY, LIGHT_DENIM, MID_DENIM, OTHER.
              - pattern: SOLID, STRIPE, CHECK or PRINT (PRINT includes graphics and large logos).
              - warmth: 1 to 5 by fabric thickness (1 = very thin summer wear, 3 = regular long sleeve or \
            trousers, 5 = padded winter coat).
              - formality: 1 to 5 (1 = sportswear, 3 = everyday casual, 5 = formal suit).
              - target: who the garment is cut for, MALE, FEMALE or UNISEX. Use UNISEX when unsure.
              - confidence: 0 to 1, how sure you are about category and color.
              - x1, y1, x2, y2: tight bounding box of that piece in pixels of this image, origin at the top-left.""";

    private final OutfitProperties props;
    private final AiUsageService usage;

    private volatile AnthropicClient client;

    public ClaudeVisionService(OutfitProperties props, AiUsageService usage) {
        this.props = props;
        this.usage = usage;
    }

    @Override
    public Analysis analyze(Long userId, byte[] jpeg, int width, int height, String filename) {
        usage.consume(userId); // 한도 초과면 여기서 429

        StructuredMessage<Result> response;
        try {
            StructuredMessageCreateParams<Result> params = MessageCreateParams.builder()
                    .model(props.getVision().getModel())
                    .maxTokens(2000L)
                    .outputConfig(Result.class)
                    .addUserMessageOfContentBlockParams(List.of(
                            ContentBlockParam.ofImage(ImageBlockParam.builder()
                                    .source(Base64ImageSource.builder()
                                            .mediaType(Base64ImageSource.MediaType.IMAGE_JPEG)
                                            .data(Base64.getEncoder().encodeToString(jpeg))
                                            .build())
                                    .build()),
                            ContentBlockParam.ofText(TextBlockParam.builder()
                                    .text(PROMPT.formatted(width, height))
                                    .build())))
                    .build();
            response = client().messages().create(params);
        } catch (ResponseStatusException e) {
            usage.refund(userId);
            throw e;
        } catch (RuntimeException e) {
            usage.refund(userId); // 우리 쪽 잘못이 아니므로 한도에서 빼 준다
            log.warn("Claude 호출 실패: {}", e.toString());
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                    "사진 분석 서비스에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.", e);
        }

        if (response.stopReason().equals(Optional.of(StopReason.REFUSAL))) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "이 사진은 분석할 수 없어요. 다른 사진으로 시도해 주세요.");
        }

        Result result = response.content().stream()
                .flatMap(cb -> cb.text().stream())
                .map(typed -> typed.text())
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                        "사진 분석 결과를 받지 못했어요. 다시 시도해 주세요."));

        log.debug("[claude-vision] user={} people={} items={} (in={}, out={} tokens)",
                userId, result.peopleCount, result.items == null ? 0 : result.items.size(),
                response.usage().inputTokens(), response.usage().outputTokens());
        return toAnalysis(result, width, height);
    }

    private Analysis toAnalysis(Result r, int width, int height) {
        List<Item> items = new ArrayList<>();
        if (r.items != null) {
            for (Detected d : r.items) {
                Category category = parseCategory(d.category);
                if (category == null) {
                    continue; // 모르는 종류는 버린다
                }
                String color = d.colorName == null ? null : d.colorName.trim().toUpperCase();
                if (color == null || !PALETTE.contains(color)) {
                    color = null; // OTHER 등은 사용자가 직접 고르게 비워 둔다
                }
                double conf = Math.max(0.0, Math.min(1.0, d.confidence));
                Box box = new Box(clamp(d.x1, width), clamp(d.y1, height), clamp(d.x2, width), clamp(d.y2, height));
                items.add(new Item(category, limit(blankToNull(d.subType), 30), color, parsePattern(d.pattern),
                        level(d.warmth), level(d.formality), parseTarget(d.target), conf, box));
            }
        }
        return new Analysis(Math.max(0, r.peopleCount), mergeShoes(items));
    }

    /** 왼쪽·오른쪽 신발이 따로 나오면 한 켤레로 합친다 (색과 세부 종류가 같은 신발끼리). */
    static List<Item> mergeShoes(List<Item> items) {
        List<Item> merged = new ArrayList<>();
        for (Item item : items) {
            int same = -1;
            for (int i = 0; i < merged.size(); i++) {
                Item m = merged.get(i);
                if (item.category() == Category.SHOES && m.category() == Category.SHOES
                        && Objects.equals(m.colorName(), item.colorName())
                        && Objects.equals(m.subType(), item.subType())) {
                    same = i;
                }
            }
            if (same < 0) {
                merged.add(item);
                continue;
            }
            Item m = merged.get(same);
            merged.set(same, new Item(m.category(), m.subType(), m.colorName(), m.pattern(), m.warmth(), m.formality(), m.target(),
                    m.confidence(), union(m.box(), item.box())));
        }
        return merged;
    }

    private static Target parseTarget(String value) {
        try {
            return Target.valueOf(value == null ? "" : value.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            return Target.UNISEX;
        }
    }

    private static Box union(Box a, Box b) {
        if (a == null || b == null) {
            return a == null ? b : a;
        }
        return new Box(Math.min(a.x1(), b.x1()), Math.min(a.y1(), b.y1()),
                Math.max(a.x2(), b.x2()), Math.max(a.y2(), b.y2()));
    }

    private AnthropicClient client() {
        AnthropicClient c = client;
        if (c == null) {
            synchronized (this) {
                c = client;
                if (c == null) {
                    String key = props.getVision().getApiKey();
                    try {
                        c = (key == null || key.isBlank() || "CHANGE_ME".equals(key))
                                ? AnthropicOkHttpClient.fromEnv() // ANTHROPIC_API_KEY 등 환경 인증
                                : AnthropicOkHttpClient.builder().apiKey(key).build();
                    } catch (RuntimeException e) {
                        throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                                "사진 분석용 AI 키가 설정되지 않았어요. (outfit.vision.api-key)", e);
                    }
                    client = c;
                }
            }
        }
        return c;
    }

    private static Category parseCategory(String s) {
        if (s == null) {
            return null;
        }
        try {
            return Category.valueOf(s.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private static Pattern parsePattern(String s) {
        if (s == null) {
            return null;
        }
        try {
            return Pattern.valueOf(s.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    /** 1~5 밖의 값은 모르는 것으로 본다. */
    private static Integer level(int v) {
        return v >= 1 && v <= 5 ? v : null;
    }

    private static String limit(String s, int max) {
        return s == null || s.length() <= max ? s : s.substring(0, max);
    }

    private static int clamp(int v, int max) {
        return Math.max(0, Math.min(max, v));
    }

    private static String blankToNull(String s) {
        return (s == null || s.isBlank()) ? null : s.trim();
    }

    // ── AI 응답 스키마 (이 클래스에서 JSON 스키마를 자동 생성한다) ──────────────

    public static class Result {
        @JsonPropertyDescription("Number of real people visible in the photo; 0 if clothes only")
        public int peopleCount;
        @JsonPropertyDescription("Every distinct wearable piece clearly visible in the photo")
        public List<Detected> items;
    }

    public static class Detected {
        @JsonPropertyDescription("TOP, BOTTOM, OUTER or SHOES")
        public String category;
        @JsonPropertyDescription("Short Korean name of the garment, e.g. 셔츠, 슬랙스")
        public String subType;
        @JsonPropertyDescription("Dominant color: WHITE, BLACK, GREY, BEIGE, CREAM, YELLOW_BEIGE, BROWN, KHAKI, NAVY, LIGHT_DENIM, MID_DENIM or OTHER")
        public String colorName;
        @JsonPropertyDescription("SOLID, STRIPE, CHECK or PRINT")
        public String pattern;
        @JsonPropertyDescription("Fabric thickness from 1 (very thin) to 5 (padded winter coat)")
        public int warmth;
        @JsonPropertyDescription("Formality from 1 (sportswear) to 5 (formal suit)")
        public int formality;
        @JsonPropertyDescription("MALE, FEMALE or UNISEX")
        public String target;
        @JsonPropertyDescription("Confidence from 0 to 1")
        public double confidence;
        @JsonPropertyDescription("Bounding box left edge in pixels")
        public int x1;
        @JsonPropertyDescription("Bounding box top edge in pixels")
        public int y1;
        @JsonPropertyDescription("Bounding box right edge in pixels")
        public int x2;
        @JsonPropertyDescription("Bounding box bottom edge in pixels")
        public int y2;
    }
}
