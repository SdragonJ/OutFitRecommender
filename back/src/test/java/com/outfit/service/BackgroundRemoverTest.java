package com.outfit.service;

import com.outfit.config.OutfitProperties;
import com.outfit.domain.Category;
import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.Test;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.File;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.stream.Stream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class BackgroundRemoverTest {

    @Test
    void 모델이_없으면_null을_돌려주고_죽지_않는다() {
        OutfitProperties props = new OutfitProperties();
        props.getCutout().setModelPath("./no-such-model.onnx");
        props.getCutout().setClothModelPath("./no-such-cloth-model.onnx");
        BackgroundRemover r = new BackgroundRemover(props);
        assertTrue(!r.isAvailable());
        assertNull(r.cutoutOrNull(new BufferedImage(10, 10, BufferedImage.TYPE_INT_RGB), Category.TOP, true));
        assertNull(r.cutoutOrNull(new BufferedImage(10, 10, BufferedImage.TYPE_INT_RGB), Category.TOP, false));
    }

    /** 실제 모델 + uploads 사진으로 결과 PNG 를 만들어 눈으로 확인할 수 있게 build/cutout-out 에 저장. */
    @Test
    void 실제_사진에서_배경이_지워진다() throws Exception {
        Path model = Paths.get("models/u2netp.onnx");
        Path clothModel = Paths.get("models/u2net_cloth_seg.onnx");
        Path uploads = Paths.get("uploads");
        Assumptions.assumeTrue(Files.isRegularFile(model) && Files.isRegularFile(clothModel) && Files.isDirectory(uploads));

        OutfitProperties props = new OutfitProperties();
        props.getCutout().setModelPath(model.toString());
        props.getCutout().setClothModelPath(clothModel.toString());
        BackgroundRemover r = new BackgroundRemover(props);
        assertTrue(r.isAvailable());

        Path out = Paths.get("build/cutout-out");
        Files.createDirectories(out);
        int ok = 0;
        try (Stream<Path> files = Files.list(uploads)) {
            for (Path f : (Iterable<Path>) files.filter(p -> p.toString().endsWith(".jpg"))::iterator) {
                BufferedImage src = ImageIO.read(f.toFile());
                // uploads 의 사진은 전부 사람이 입은 사진 → 상의/하의 각각으로 잘라 본다
                for (Category cat : new Category[]{Category.TOP, Category.BOTTOM}) {
                    BufferedImage cut = r.cutoutOrNull(src, cat, true);
                    System.out.println(f.getFileName() + " " + cat + " -> " + (cut == null ? "null(원본 사용)"
                            : cut.getWidth() + "x" + cut.getHeight()));
                    if (cut != null) {
                        ok++;
                        assertTrue(cut.getColorModel().hasAlpha());
                        ImageIO.write(cut, "png", new File(out.toFile(), f.getFileName() + "." + cat + ".png"));
                    }
                }
            }
        }
        assertTrue(ok > 0, "하나도 배경 제거에 성공하지 못함");
    }
}
