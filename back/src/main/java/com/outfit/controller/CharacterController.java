package com.outfit.controller;

import com.outfit.service.CharacterAssets;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** 기본 캐릭터 그림 (A 여자, B 남자). 개인 정보가 아니라 로그인 없이 내려준다. */
@RestController
public class CharacterController {

    @GetMapping(value = "/api/characters/{id}", produces = MediaType.IMAGE_JPEG_VALUE)
    public Resource character(@PathVariable String id, @RequestParam(defaultValue = "") String hair) {
        if (!"A".equals(id) && !"B".equals(id) && !"C".equals(id) && !"D".equals(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "없는 캐릭터예요.");
        }
        byte[] image = CharacterAssets.readCharacter(id, hair);
        if (image == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "캐릭터 그림이 아직 없어요.");
        }
        return new ByteArrayResource(image);
    }

    /** 착용 이미지 위에 겹치는 머리 (투명 PNG). */
    @GetMapping(value = "/api/characters/{id}/hair", produces = MediaType.IMAGE_PNG_VALUE)
    public Resource hair(@PathVariable String id, @RequestParam(defaultValue = "") String hair,
                         @RequestParam String season) {
        byte[] image = CharacterAssets.hasHairLayer(id) ? CharacterAssets.readHairLayer(id, hair, season) : null;
        if (image == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "머리 그림이 없어요.");
        }
        return new ByteArrayResource(image);
    }
}
