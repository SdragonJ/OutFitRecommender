package com.outfit.domain;

/** 옷 카테고리 = 코디 슬롯. 별도 코드 테이블 없이 상수로 관리 (DB_SCHEMA.md §2). */
public enum Category {
    TOP,
    BOTTOM,
    OUTER,
    SHOES
}
