package com.outfit.service;

import java.awt.image.BufferedImage;

/** 단색(크로마) 배경으로 생성한 옷 이미지에서 배경을 지우고, 흰 테두리를 둘러 옷 크기에 맞춰 자른다. */
final class ProductCutout {

    private static final int NEAR = 90;   // 배경색과 이 거리 안이면 완전히 투명
    private static final int FAR = 150;   // 이 거리부터는 완전히 불투명

    private ProductCutout() {
    }

    /** 모서리가 선명한 단색이 아니면(배경 지시를 안 따른 경우) null. */
    static BufferedImage cutOrNull(BufferedImage src) {
        int w = src.getWidth();
        int h = src.getHeight();
        int[] corners = {src.getRGB(2, 2), src.getRGB(w - 3, 2), src.getRGB(2, h - 3), src.getRGB(w - 3, h - 3)};
        int r = 0, g = 0, b = 0;
        for (int c : corners) {
            r += (c >> 16) & 0xFF;
            g += (c >> 8) & 0xFF;
            b += c & 0xFF;
        }
        r /= 4;
        g /= 4;
        b /= 4;
        if (Math.max(r, Math.max(g, b)) - Math.min(r, Math.min(g, b)) < 120) {
            return null;
        }
        boolean greenKey = g > r && g > b;

        int[] argb = new int[w * h];
        int minX = w, minY = h, maxX = -1, maxY = -1;
        for (int y = 0; y < h; y++) {
            for (int x = 0; x < w; x++) {
                int p = src.getRGB(x, y);
                int pr = (p >> 16) & 0xFF, pg = (p >> 8) & 0xFF, pb = p & 0xFF;
                double d = Math.sqrt((pr - r) * (pr - r) + (pg - g) * (pg - g) + (pb - b) * (pb - b));
                int a = d <= NEAR ? 0 : d >= FAR ? 255 : (int) ((d - NEAR) * 255 / (FAR - NEAR));
                if (a == 0) {
                    continue;
                }
                if (d < FAR + 60) { // 가장자리에 번진 배경색을 뺀다
                    if (greenKey) {
                        pg = Math.min(pg, Math.max(pr, pb));
                    } else {
                        int cap = Math.max(pg, Math.min(pr, pb) - 40);
                        pr = Math.min(pr, Math.max(cap, pg));
                        pb = Math.min(pb, Math.max(cap, pg));
                    }
                }
                argb[y * w + x] = (a << 24) | (pr << 16) | (pg << 8) | pb;
                if (a > 128) {
                    minX = Math.min(minX, x);
                    maxX = Math.max(maxX, x);
                    minY = Math.min(minY, y);
                    maxY = Math.max(maxY, y);
                }
            }
        }
        if (maxX < 0) {
            return null;
        }

        int border = Math.max(2, Math.max(w, h) / 160);
        int ox = minX - border - 2;
        int oy = minY - border - 2;
        int ow = maxX - minX + 1 + 2 * (border + 2);
        int oh = maxY - minY + 1 + 2 * (border + 2);
        BufferedImage out = new BufferedImage(ow, oh, BufferedImage.TYPE_INT_ARGB);
        for (int y = 0; y < oh; y++) {
            for (int x = 0; x < ow; x++) {
                int sx = x + ox, sy = y + oy;
                int p = sx >= 0 && sy >= 0 && sx < w && sy < h ? argb[sy * w + sx] : 0;
                int a = p >>> 24;
                if (a == 255) {
                    out.setRGB(x, y, p);
                } else if (nearSolid(argb, w, h, sx, sy, border)) {
                    // 옷 둘레의 흰 테두리: 반투명 가장자리는 흰색과 섞는다
                    int pr = (((p >> 16) & 0xFF) * a + 255 * (255 - a)) / 255;
                    int pg = (((p >> 8) & 0xFF) * a + 255 * (255 - a)) / 255;
                    int pb = ((p & 0xFF) * a + 255 * (255 - a)) / 255;
                    out.setRGB(x, y, 0xFF000000 | (pr << 16) | (pg << 8) | pb);
                } else {
                    out.setRGB(x, y, p);
                }
            }
        }
        return out;
    }

    private static boolean nearSolid(int[] argb, int w, int h, int x, int y, int radius) {
        for (int dy = -radius; dy <= radius; dy++) {
            for (int dx = -radius; dx <= radius; dx++) {
                int nx = x + dx, ny = y + dy;
                if (dx * dx + dy * dy <= radius * radius && nx >= 0 && ny >= 0 && nx < w && ny < h
                        && (argb[ny * w + nx] >>> 24) > 128) {
                    return true;
                }
            }
        }
        return false;
    }
}
