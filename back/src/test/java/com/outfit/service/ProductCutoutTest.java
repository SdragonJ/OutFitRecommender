package com.outfit.service;

import org.junit.jupiter.api.Test;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;

import static org.assertj.core.api.Assertions.assertThat;

class ProductCutoutTest {

    private static BufferedImage square(Color background) {
        BufferedImage img = new BufferedImage(320, 320, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = img.createGraphics();
        g.setColor(background);
        g.fillRect(0, 0, 320, 320);
        g.setColor(new Color(120, 80, 50));
        g.fillRect(100, 100, 120, 120);
        g.dispose();
        return img;
    }

    @Test
    void removesChromaBackgroundAndAddsWhiteBorder() {
        BufferedImage out = ProductCutout.cutOrNull(square(Color.GREEN));

        assertThat(out.getWidth()).isEqualTo(128); // 옷 120 + (테두리 2 + 여유 2) * 2
        assertThat(out.getRGB(0, 0) >>> 24).isZero();
        assertThat(out.getRGB(2, 64)).isEqualTo(0xFFFFFFFF);
        assertThat(out.getRGB(64, 64)).isEqualTo(0xFF785032);
    }

    @Test
    void keepsImageWhenBackgroundIsNotChroma() {
        assertThat(ProductCutout.cutOrNull(square(Color.WHITE))).isNull();
    }
}
