package com.outfit.service;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.ZoneId;

/**
 * 캐릭터 기본 그림과 착용 지시문 읽기.
 * 개발 중에는 소스 폴더의 파일을 매번 읽어 재시작 없이 최신 내용이 반영되고, 없으면(배포 jar) 빌드에 담긴 것을 쓴다.
 */
public final class CharacterAssets {

    private CharacterAssets() {
    }

    /**
     * 지금 계절 배경의 캐릭터 그림(characters/season/C_winter.jpg). 없으면 기본 그림(characters/C.jpg).
     * 여름은 기본 그림이 그대로 여름 배경이다. 기본 그림을 계절 그림보다 나중에 바꾸면 새 기본 그림을 쓴다.
     */
    public static byte[] readCharacter(String id) {
        String base = "characters/" + id + ".jpg";
        String seasonal = "characters/season/" + id + "_" + season() + ".jpg";
        Path root = Path.of("src/main/resources");
        try {
            if (Files.isRegularFile(root.resolve(base)) && Files.isRegularFile(root.resolve(seasonal))
                    && Files.getLastModifiedTime(root.resolve(base)).compareTo(Files.getLastModifiedTime(root.resolve(seasonal))) > 0) {
                return read(base);
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        byte[] image = read(seasonal);
        return image != null ? image : read(base);
    }

    /** 한국 날짜의 월 기준: 3~5 봄, 6~8 여름, 9~11 가을, 12~2 겨울. */
    public static String season() {
        int month = LocalDate.now(ZoneId.of("Asia/Seoul")).getMonthValue();
        if (month >= 3 && month <= 5) {
            return "spring";
        }
        if (month >= 6 && month <= 8) {
            return "summer";
        }
        return month >= 9 && month <= 11 ? "fall" : "winter";
    }

    /** @param path 예: characters/C.jpg, prompts/character-C.txt. 없으면 null */
    public static byte[] read(String path) {
        Path source = Path.of("src/main/resources", path);
        try {
            if (Files.isRegularFile(source)) {
                return Files.readAllBytes(source);
            }
            try (InputStream in = CharacterAssets.class.getResourceAsStream("/" + path)) {
                return in == null ? null : in.readAllBytes();
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
