package com.outfit.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.MemoryCacheImageOutputStream;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;

/** 옷 사진 전처리: 읽기 / 줄이기 / 자르기 / JPEG 인코딩. (AI 비용 절감 + 상하의 분리 저장용) */
@Component
public class ImageProcessor {

    /** 박스가 사진 한 변의 이 비율보다 작으면 신뢰하지 않고 전체 사진을 쓴다. */
    private static final double MIN_BOX_RATIO = 0.08;
    /** 자를 때 박스 주변에 여유를 둔다. */
    private static final double PAD_RATIO = 0.04;

    public BufferedImage read(byte[] bytes) {
        try {
            BufferedImage img = ImageIO.read(new ByteArrayInputStream(bytes));
            if (img == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "읽을 수 없는 이미지예요. JPG 또는 PNG 사진을 올려 주세요.");
            }
            return img;
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "이미지를 읽지 못했어요.", e);
        }
    }

    /** 긴 변이 {@code maxEdge} 를 넘으면 비율을 유지해서 줄인다. 투명 배경은 흰색으로 채워 RGB 로 만든다. */
    public BufferedImage fit(BufferedImage src, int maxEdge) {
        int w = src.getWidth();
        int h = src.getHeight();
        double scale = Math.min(1.0, (double) maxEdge / Math.max(w, h));
        int nw = Math.max(1, (int) Math.round(w * scale));
        int nh = Math.max(1, (int) Math.round(h * scale));
        BufferedImage out = new BufferedImage(nw, nh, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = out.createGraphics();
        try {
            g.setColor(Color.WHITE);
            g.fillRect(0, 0, nw, nh);
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
            g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
            g.drawImage(src, 0, 0, nw, nh, null);
        } finally {
            g.dispose();
        }
        return out;
    }

    /**
     * 박스 영역을 (여유를 두고) 잘라낸다. 박스가 없거나 비정상이면 null — 호출부가 전체 사진을 쓴다.
     */
    public BufferedImage cropOrNull(BufferedImage img, VisionService.Box box) {
        if (box == null) {
            return null;
        }
        int w = img.getWidth();
        int h = img.getHeight();
        int x1 = Math.min(box.x1(), box.x2());
        int x2 = Math.max(box.x1(), box.x2());
        int y1 = Math.min(box.y1(), box.y2());
        int y2 = Math.max(box.y1(), box.y2());

        int padX = (int) Math.round(w * PAD_RATIO);
        int padY = (int) Math.round(h * PAD_RATIO);
        x1 = Math.max(0, x1 - padX);
        y1 = Math.max(0, y1 - padY);
        x2 = Math.min(w, x2 + padX);
        y2 = Math.min(h, y2 + padY);

        if ((x2 - x1) < w * MIN_BOX_RATIO || (y2 - y1) < h * MIN_BOX_RATIO) {
            return null;
        }
        // getSubimage 는 원본과 버퍼를 공유하므로 복사본을 돌려준다.
        BufferedImage sub = img.getSubimage(x1, y1, x2 - x1, y2 - y1);
        BufferedImage copy = new BufferedImage(sub.getWidth(), sub.getHeight(), BufferedImage.TYPE_INT_RGB);
        Graphics2D g = copy.createGraphics();
        try {
            g.drawImage(sub, 0, 0, null);
        } finally {
            g.dispose();
        }
        return copy;
    }

    public byte[] toJpeg(BufferedImage img) {
        ImageWriter writer = ImageIO.getImageWritersByFormatName("jpeg").next();
        try (ByteArrayOutputStream bos = new ByteArrayOutputStream();
             MemoryCacheImageOutputStream ios = new MemoryCacheImageOutputStream(bos)) {
            ImageWriteParam param = writer.getDefaultWriteParam();
            param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
            param.setCompressionQuality(0.85f);
            writer.setOutput(ios);
            writer.write(null, new IIOImage(img, null, null), param);
            ios.flush();
            return bos.toByteArray();
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "이미지 변환 실패", e);
        } finally {
            writer.dispose();
        }
    }
}
