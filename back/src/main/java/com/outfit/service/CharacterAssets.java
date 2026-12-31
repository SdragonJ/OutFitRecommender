package com.outfit.service;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

/**
 * 캐릭터 기본 그림과 착용 지시문 읽기.
 * 개발 중에는 소스 폴더의 파일을 매번 읽어 재시작 없이 최신 내용이 반영되고, 없으면(배포 jar) 빌드에 담긴 것을 쓴다.
 */
public final class CharacterAssets {

    private CharacterAssets() {
    }

    /**
     * 지금 계절 배경의 캐릭터 그림(characters/season/C_winter.jpg). 없으면 기본 그림(characters/C.jpg).
     * 여름은 기본 그림이 그대로 여름 배경이다. 기본 그림을 바꾸면 계절 그림도 다시 만들어야 한다.
     */
    public static byte[] readCharacter(String id) {
        String base = "characters/" + id + ".jpg";
        String seasonal = "characters/season/" + id + "_" + season() + ".jpg";
        byte[] image = read(seasonal);
        return image != null ? image : read(base);
    }

    /**
     * 캐릭터 설정에서 고른 머리의 그림(characters/hair/A_black_bob_wave.jpg). 계절 그림(A_black_bob_wave_winter.jpg)이 있으면 그것을 쓴다.
     * 머리를 고르지 않았거나 그림이 없으면 {@link #readCharacter(String)}.
     */
    public static byte[] readCharacter(String id, String hair) {
        if (!HAIRS.contains(hair)) {
            return readCharacter(id);
        }
        String name = "characters/hair/" + id + "_" + hair;
        byte[] image = read(name + "_" + season() + ".jpg");
        if (image == null) {
            image = read(name + ".jpg");
        }
        return image != null ? image : readCharacter(id);
    }

    private static final List<String> HAIRS = List.of(
            "black_long_straight", "black_long_wave", "black_bob_straight", "black_bob_wave",
            "brown_long_straight", "brown_long_wave", "brown_bob_straight", "brown_bob_wave");

    /** 머리를 겹쳐 보여 주는 캐릭터(여자). 착용 이미지는 머리를 묶은 바탕(characters/bun)으로 만든다. */
    public static boolean hasHairLayer(String id) {
        return "A".equals(id) || "C".equals(id);
    }

    /** 지금 계절의 머리 묶은 바탕 그림. 없으면 null. 여름은 계절 표시 없는 파일이다. */
    public static byte[] readBun(String id) {
        byte[] image = read("characters/bun/" + id + "_" + season() + ".jpg");
        return image != null ? image : "summer".equals(season()) ? read("characters/bun/" + id + ".jpg") : null;
    }

    /** 착용 이미지 위에 겹칠 머리(characters/layer/A_black_bob_wave_winter.png). '' 는 A 의 기본 머리. 없으면 null. */
    public static byte[] readHairLayer(String id, String hair, String season) {
        String name = hair.isEmpty() ? "brown_long_wave" : hair;
        if (!HAIRS.contains(name) || !List.of("spring", "summer", "fall", "winter").contains(season)) {
            return null;
        }
        return read("characters/layer/" + id + "_" + name + "_" + season + ".png");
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
