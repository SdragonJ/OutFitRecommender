package com.outfit.domain;

/** 옷의 착용 대상. 남자 캐릭터에는 MALE·UNISEX, 여자 캐릭터에는 FEMALE·UNISEX 만 입힌다. */
public enum Target {
    MALE,
    FEMALE,
    UNISEX;

    /** @param gender 고른 성별. null 이면 가리지 않는다. */
    public boolean fits(Target gender) {
        return gender == null || this == UNISEX || this == gender;
    }
}
