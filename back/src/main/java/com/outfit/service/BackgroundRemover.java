package com.outfit.service;

import ai.onnxruntime.OnnxTensor;
import ai.onnxruntime.OrtEnvironment;
import ai.onnxruntime.OrtSession;
import com.outfit.config.OutfitProperties;
import com.outfit.domain.Category;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import javax.imageio.ImageIO;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.FloatBuffer;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Map;

/**
 * 옷 사진의 배경을 지워 투명 PNG 로 만든다 (D13). ONNX 모델을 서버 안에서 직접 돌린다.
 * 사진이 외부로 나가지 않고 호출 비용이 없다.
 *
 * <p>사진 종류에 따라 모델을 나눠 쓴다.
 * <ul>
 *   <li><b>옷만 찍은 사진</b>: U2Net-P (가장 눈에 띄는 물체 분리) — 옷이 곧 주인공이라 잘 맞는다.</li>
 *   <li><b>사람이 입은 사진</b>: U2Net 옷 분할 모델 — 상의/하의/원피스 영역만 남기고 피부·배경은 지운다.
 *       (눈에 띄는 물체 모델을 쓰면 팔·손을 잘라 내서 쓸 수 없었다.)</li>
 * </ul>
 * 신발처럼 옷 분할 모델이 다루지 않는 종류는 입은 사진에서 억지로 자르지 않는다.
 *
 * <p>모델 파일이 없거나 로드/추론에 실패하면 예외 대신 {@code null} 을 돌려준다 —
 * 호출부는 기존처럼 사각형으로 자른 JPEG 를 쓰면 된다. (등록 자체는 절대 막지 않는다)
 */
@Component
public class BackgroundRemover {

    private static final Logger log = LoggerFactory.getLogger(BackgroundRemover.class);

    private static final float[] MEAN = {0.485f, 0.456f, 0.406f};
    private static final float[] STD = {0.229f, 0.224f, 0.225f};

    /** 옷 분할 모델 출력 채널: 0 배경, 1 상의, 2 하의, 3 상하의 일체(원피스 등). */
    private static final int CLS_UPPER = 1;
    private static final int CLS_LOWER = 2;
    private static final int CLS_FULL = 3;

    /** 마스크 값이 이 범위에서 0→1 로 부드럽게 올라가게 해서 가장자리를 또렷하게 한다. */
    private static final float[] EDGE_SALIENT = {0.15f, 0.85f};
    /** 옷 분할은 확률이라 흐릿한 구간이 곧 노이즈다 → 더 좁게 잡아 얼룩을 지운다. */
    private static final float[] EDGE_CLOTH = {0.40f, 0.60f};
    /** 옷으로 인정하는 알파 하한 (잘라낼 영역 계산용). */
    private static final int ALPHA_MIN = 32;
    /** 옷이 사진의 이 비율보다 작거나 크면 마스크를 신뢰하지 않는다. */
    private static final double MIN_COVERAGE = 0.05;
    private static final double MAX_COVERAGE = 0.97;
    private static final double PAD_RATIO = 0.03;

    /** 로드된 ONNX 모델 1개. size 는 모델 입력 한 변(px). */
    private record Model(OrtSession session, String inputName, int size) {
    }

    private final OrtEnvironment env;
    private final Model salient; // 옷만 찍은 사진용
    private final Model cloth;   // 입은 사진용

    public BackgroundRemover(OutfitProperties props) {
        OutfitProperties.Cutout cfg = props.getCutout();
        OrtEnvironment e = null;
        Model sal = null;
        Model clo = null;
        if (!cfg.isEnabled()) {
            log.info("배경 제거 꺼짐 (outfit.cutout.enabled=false)");
        } else {
            try {
                e = OrtEnvironment.getEnvironment();
                sal = load(e, cfg.getModelPath(), 320, "옷만 찍은 사진용");
                clo = load(e, cfg.getClothModelPath(), 768, "입은 사진용(옷 분할)");
            } catch (Exception | LinkageError ex) {
                log.warn("ONNX 런타임 초기화 실패, 배경 제거를 건너뜁니다: {}", ex.toString());
                sal = null;
                clo = null;
            }
        }
        this.env = e;
        this.salient = sal;
        this.cloth = clo;
    }

    private static Model load(OrtEnvironment env, String modelPath, int size, String label) {
        Path model = Paths.get(modelPath).toAbsolutePath().normalize();
        if (!Files.isRegularFile(model)) {
            log.warn("배경 제거 모델 파일이 없어 건너뜁니다 [{}]: {} (실행.txt 의 모델 내려받기 참고)", label, model);
            return null;
        }
        try {
            OrtSession s = env.createSession(model.toString(), new OrtSession.SessionOptions());
            log.info("배경 제거 모델 로드 완료 [{}]: {}", label, model);
            return new Model(s, s.getInputNames().iterator().next(), size);
        } catch (Exception ex) {
            log.warn("배경 제거 모델 로드 실패 [{}], 건너뜁니다: {}", label, ex.toString());
            return null;
        }
    }

    public boolean isAvailable() {
        return salient != null || cloth != null;
    }

    /**
     * 옷 영역만 남기고 투명하게 만든 뒤, 옷 둘레에 맞춰 잘라서 돌려준다.
     *
     * @param worn     true 면 사람이 입은 사진 (옷 분할 모델 사용), false 면 옷만 찍은 사진
     * @param category AI 가 제안한 옷 종류 (입은 사진에서 어느 영역을 남길지 결정). null 이면 상·하의 모두.
     * @return 사용할 수 없거나 결과를 신뢰할 수 없으면 null
     */
    public BufferedImage cutoutOrNull(BufferedImage src, Category category, boolean worn) {
        try {
            int w = src.getWidth();
            int h = src.getHeight();
            float[][] mask;
            if (worn) {
                if (cloth == null || category == Category.SHOES) {
                    return null; // 신발 등은 옷 분할 모델이 다루지 않는다 → 원본 사용
                }
                mask = predictClothMask(src, category);
            } else {
                if (salient == null) {
                    return null;
                }
                mask = predictSalientMask(src);
            }
            int[] alpha = upscaleAlpha(mask, w, h, worn ? EDGE_CLOTH : EDGE_SALIENT);
            keepLargestBlob(alpha, w, h);

            // 알파가 충분한 영역의 경계 상자와 점유율
            int minX = w, minY = h, maxX = -1, maxY = -1;
            long solid = 0;
            for (int y = 0; y < h; y++) {
                for (int x = 0; x < w; x++) {
                    if (alpha[y * w + x] >= ALPHA_MIN) {
                        solid++;
                        if (x < minX) minX = x;
                        if (x > maxX) maxX = x;
                        if (y < minY) minY = y;
                        if (y > maxY) maxY = y;
                    }
                }
            }
            double coverage = (double) solid / ((double) w * h);
            if (maxX < 0 || coverage < MIN_COVERAGE || coverage > MAX_COVERAGE) {
                log.debug("배경 제거 결과 불신 (coverage={}) → 원본 사용", String.format("%.3f", coverage));
                return null;
            }

            int padX = (int) Math.round(w * PAD_RATIO);
            int padY = (int) Math.round(h * PAD_RATIO);
            int x1 = Math.max(0, minX - padX);
            int y1 = Math.max(0, minY - padY);
            int x2 = Math.min(w - 1, maxX + padX);
            int y2 = Math.min(h - 1, maxY + padY);

            BufferedImage out = new BufferedImage(x2 - x1 + 1, y2 - y1 + 1, BufferedImage.TYPE_INT_ARGB);
            for (int y = y1; y <= y2; y++) {
                for (int x = x1; x <= x2; x++) {
                    int rgb = src.getRGB(x, y) & 0x00FFFFFF;
                    out.setRGB(x - x1, y - y1, (alpha[y * w + x] << 24) | rgb);
                }
            }
            return out;
        } catch (Exception | LinkageError ex) {
            log.warn("배경 제거 실패, 원본을 사용합니다: {}", ex.toString());
            return null;
        }
    }

    public byte[] toPng(BufferedImage img) {
        try (ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
            ImageIO.write(img, "png", bos);
            return bos.toByteArray();
        } catch (IOException e) {
            throw new IllegalStateException("PNG 변환 실패", e);
        }
    }

    /** 모델 입력 크기로 줄이고 정규화한 NCHW float 배열을 만든다. */
    private static float[] toInput(BufferedImage src, int size) {
        BufferedImage small = new BufferedImage(size, size, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = small.createGraphics();
        try {
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
            g.drawImage(src, 0, 0, size, size, null);
        } finally {
            g.dispose();
        }
        int plane = size * size;
        float[] data = new float[3 * plane];
        int maxVal = 1;
        int[] px = small.getRGB(0, 0, size, size, null, 0, size);
        for (int p : px) {
            maxVal = Math.max(maxVal, Math.max((p >> 16) & 0xFF, Math.max((p >> 8) & 0xFF, p & 0xFF)));
        }
        for (int i = 0; i < plane; i++) {
            int p = px[i];
            data[i] = (((p >> 16) & 0xFF) / (float) maxVal - MEAN[0]) / STD[0];
            data[plane + i] = (((p >> 8) & 0xFF) / (float) maxVal - MEAN[1]) / STD[1];
            data[2 * plane + i] = ((p & 0xFF) / (float) maxVal - MEAN[2]) / STD[2];
        }
        return data;
    }

    /** 옷만 찍은 사진: 가장 눈에 띄는 물체의 마스크 (0~1 로 정규화). */
    private float[][] predictSalientMask(BufferedImage src) throws Exception {
        int size = salient.size();
        float[] data = toInput(src, size);
        try (OnnxTensor input = OnnxTensor.createTensor(env, FloatBuffer.wrap(data), new long[]{1, 3, size, size});
             OrtSession.Result result = salient.session().run(Map.of(salient.inputName(), input))) {
            float[][] m = ((float[][][][]) result.get(0).getValue())[0][0];
            float min = Float.MAX_VALUE;
            float max = -Float.MAX_VALUE;
            for (float[] row : m) {
                for (float v : row) {
                    min = Math.min(min, v);
                    max = Math.max(max, v);
                }
            }
            float range = Math.max(1e-6f, max - min);
            float[][] norm = new float[size][size];
            for (int y = 0; y < size; y++) {
                for (int x = 0; x < size; x++) {
                    norm[y][x] = (m[y][x] - min) / range;
                }
            }
            return norm;
        }
    }

    /**
     * 입은 사진: 옷 분할 모델의 채널별 확률(softmax) 중 이 옷 종류에 해당하는 채널만 더한다.
     * 상의·아우터 → 상의 + 일체형, 하의 → 하의 + 일체형. 피부·배경은 0 이 된다.
     */
    private float[][] predictClothMask(BufferedImage src, Category category) throws Exception {
        int size = cloth.size();
        float[] data = toInput(src, size);
        boolean wantUpper = category == null || category == Category.TOP || category == Category.OUTER;
        boolean wantLower = category == null || category == Category.BOTTOM;
        try (OnnxTensor input = OnnxTensor.createTensor(env, FloatBuffer.wrap(data), new long[]{1, 3, size, size});
             OrtSession.Result result = cloth.session().run(Map.of(cloth.inputName(), input))) {
            float[][][] o = ((float[][][][]) result.get(0).getValue())[0]; // [채널][y][x]
            int ch = o.length;
            float[][] mask = new float[size][size];
            for (int y = 0; y < size; y++) {
                for (int x = 0; x < size; x++) {
                    float mx = -Float.MAX_VALUE;
                    for (int c = 0; c < ch; c++) {
                        mx = Math.max(mx, o[c][y][x]);
                    }
                    float sum = 0f;
                    float want = 0f;
                    for (int c = 0; c < ch; c++) {
                        float e = (float) Math.exp(o[c][y][x] - mx);
                        sum += e;
                        if ((c == CLS_UPPER && wantUpper) || (c == CLS_LOWER && wantLower) || c == CLS_FULL) {
                            want += e;
                        }
                    }
                    mask[y][x] = want / sum;
                }
            }
            return mask;
        }
    }

    /**
     * 옷 바깥에 흩어진 얼룩 조각을 지운다: 알파가 있는 픽셀을 4방향으로 묶어 가장 큰 덩어리만 남긴다.
     * (옷이 팔·손에 가려 둘로 갈라진 경우에도 큰 쪽이 남는다 — 작은 쪽은 포기)
     */
    private static void keepLargestBlob(int[] alpha, int w, int h) {
        int[] label = new int[w * h];
        int[] stack = new int[w * h];
        int best = 0;
        int bestSize = 0;
        int next = 0;
        for (int start = 0; start < alpha.length; start++) {
            if (alpha[start] < ALPHA_MIN || label[start] != 0) {
                continue;
            }
            next++;
            int size = 0;
            int sp = 0;
            stack[sp++] = start;
            label[start] = next;
            while (sp > 0) {
                int i = stack[--sp];
                size++;
                int x = i % w;
                int y = i / w;
                if (x > 0 && alpha[i - 1] >= ALPHA_MIN && label[i - 1] == 0) { label[i - 1] = next; stack[sp++] = i - 1; }
                if (x < w - 1 && alpha[i + 1] >= ALPHA_MIN && label[i + 1] == 0) { label[i + 1] = next; stack[sp++] = i + 1; }
                if (y > 0 && alpha[i - w] >= ALPHA_MIN && label[i - w] == 0) { label[i - w] = next; stack[sp++] = i - w; }
                if (y < h - 1 && alpha[i + w] >= ALPHA_MIN && label[i + w] == 0) { label[i + w] = next; stack[sp++] = i + w; }
            }
            if (size > bestSize) {
                bestSize = size;
                best = next;
            }
        }
        for (int i = 0; i < alpha.length; i++) {
            if (label[i] != best) {
                alpha[i] = 0;
            }
        }
    }

    /** 모델 크기 마스크를 원본 크기로 부드럽게 키우고 0~255 알파로 바꾼다. */
    private int[] upscaleAlpha(float[][] mask, int w, int h, float[] edge) {
        int size = mask.length;
        BufferedImage gray = new BufferedImage(size, size, BufferedImage.TYPE_BYTE_GRAY);
        for (int y = 0; y < size; y++) {
            for (int x = 0; x < size; x++) {
                int v = Math.round(Math.max(0f, Math.min(1f, mask[y][x])) * 255f);
                gray.getRaster().setSample(x, y, 0, v);
            }
        }
        BufferedImage big = new BufferedImage(w, h, BufferedImage.TYPE_BYTE_GRAY);
        Graphics2D g = big.createGraphics();
        try {
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
            g.drawImage(gray, 0, 0, w, h, null);
        } finally {
            g.dispose();
        }
        int[] alpha = new int[w * h];
        for (int y = 0; y < h; y++) {
            for (int x = 0; x < w; x++) {
                float v = big.getRaster().getSample(x, y, 0) / 255f;
                float t = Math.max(0f, Math.min(1f, (v - edge[0]) / (edge[1] - edge[0])));
                alpha[y * w + x] = Math.round(t * t * (3f - 2f * t) * 255f); // smoothstep
            }
        }
        return alpha;
    }

    @PreDestroy
    void close() {
        for (Model m : new Model[]{salient, cloth}) {
            try {
                if (m != null) {
                    m.session().close();
                }
            } catch (Exception e) {
                log.debug("ONNX 세션 종료 중 오류: {}", e.toString());
            }
        }
    }
}
