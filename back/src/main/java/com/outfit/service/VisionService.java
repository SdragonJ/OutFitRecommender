package com.outfit.service;

import com.outfit.domain.Category;
import com.outfit.domain.Pattern;
import com.outfit.domain.Target;

import java.util.List;

/**
 * 옷 사진 분석 (FEATURE_SPEC §2). 사진 1장당 AI 를 1회 호출해서
 * "사람이 몇 명인지 + 보이는 옷 각각의 종류·색·위치" 를 돌려받는다. 결과는 "제안" 이고, 확정은 사용자가 한다.
 * 구현체: {@link StubVisionService}(기본) / {@link ClaudeVisionService}({@code outfit.vision.provider=claude}).
 */
public interface VisionService {

    /** 분석한 이미지 안의 위치 (px, 좌상단 원점). */
    record Box(int x1, int y1, int x2, int y2) {
    }

    /**
     * 사진 속 옷 1벌.
     *
     * @param colorName FEATURE_SPEC §5 팔레트 중 하나. 판단 불가면 null.
     * @param box       사진 속 위치. 모르면 null (사진 전체를 쓴다).
     */
    record Item(Category category, String subType, String colorName, Pattern pattern,
                Integer warmth, Integer formality, Target target, double confidence, Box box) {
    }

    /** @param peopleCount 사진에 보이는 사람 수 (옷만 찍은 사진이면 0). */
    record Analysis(int peopleCount, List<Item> items) {
    }

    /**
     * @param userId   사용량 한도 계산용
     * @param jpeg     이미 {@code max-image-edge} 이하로 줄여 둔 JPEG. 좌표는 이 이미지의 픽셀 기준.
     * @param filename 업로드 원본 파일명 (stub 이 힌트로만 사용)
     */
    Analysis analyze(Long userId, byte[] jpeg, int width, int height, String filename);
}
