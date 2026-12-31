package com.outfit.service;

import org.springframework.web.multipart.MultipartFile;

/** 옷 사진 원본 저장소. 현재 구현: local. S3 는 별도 논의 후 구현 (PROJECT_GOALS.md §5). */
public interface StorageService {

    /** 파일을 저장하고 공개 접근 URL 을 돌려준다. */
    String store(MultipartFile file);

    /** 서버가 만든 이미지(줄이거나 잘라낸 결과)를 저장한다. {@code extension} 은 점 없이 (예: "jpg"). */
    String store(byte[] data, String extension);

    /** {@link #store(byte[], String)} 와 같고 파일 이름 앞에 {@code prefix} 를 붙인다. */
    String store(byte[] data, String prefix, String extension);

    /** 저장된 객체의 내용 (URL 기준). */
    byte[] load(String url);

    /** 저장된 객체 삭제 (URL 기준). 실패해도 예외를 삼킬지는 호출부 판단. */
    void delete(String url);
}
