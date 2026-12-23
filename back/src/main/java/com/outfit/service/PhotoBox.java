package com.outfit.service;

import java.util.Arrays;
import java.util.List;
import java.util.Locale;

/** 사진 속 옷 위치를 사진 크기와 무관한 0~1 비율 문자열로 저장한다. */
public final class PhotoBox {

    private PhotoBox() {
    }

    static String of(VisionService.Box box, int width, int height) {
        if (box == null) {
            return null;
        }
        return String.format(Locale.ROOT, "%.4f,%.4f,%.4f,%.4f",
                ratio(Math.min(box.x1(), box.x2()), width), ratio(Math.min(box.y1(), box.y2()), height),
                ratio(Math.max(box.x1(), box.x2()), width), ratio(Math.max(box.y1(), box.y2()), height));
    }

    /** [x1, y1, x2, y2] 비율. 없으면 null. */
    public static List<Double> parse(String s) {
        return s == null ? null : Arrays.stream(s.split(",")).map(Double::valueOf).toList();
    }

    static VisionService.Box toPixels(String s, int width, int height) {
        List<Double> r = parse(s);
        return r == null ? null : new VisionService.Box(
                (int) Math.round(r.get(0) * width), (int) Math.round(r.get(1) * height),
                (int) Math.round(r.get(2) * width), (int) Math.round(r.get(3) * height));
    }

    private static double ratio(int v, int size) {
        return Math.max(0, Math.min(1, (double) v / size));
    }
}
