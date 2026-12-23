package com.outfit.service;

import java.util.List;

/** 참고 사진들과 지시문으로 새 이미지를 만든다. 모델을 바꿀 때 이 구현만 교체한다. */
public interface ImageGenerator {

    /** @return JPEG 바이트 */
    byte[] generate(String prompt, List<byte[]> jpegs);
}
