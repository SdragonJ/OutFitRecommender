package com.outfit.controller;

import com.outfit.domain.Category;
import com.outfit.dto.ClothesDtos.ClothesPatchRequest;
import com.outfit.dto.ClothesDtos.ClothesResponse;
import com.outfit.service.AuthService;
import com.outfit.service.ClothesService;
import com.outfit.service.GarmentService;
import com.outfit.service.ProductImageService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/clothes")
public class ClothesController {

    private final ClothesService clothesService;
    private final AuthService authService;

    private final GarmentService garmentService;

    private final ProductImageService productService;

    public ClothesController(ClothesService clothesService, AuthService authService, GarmentService garmentService,
                             ProductImageService productService) {
        this.productService = productService;
        this.garmentService = garmentService;
        this.clothesService = clothesService;
        this.authService = authService;
    }

    /** 옷장 목록 (카테고리 필터 선택). */
    @GetMapping
    public List<ClothesResponse> list(@RequestHeader(HttpHeaders.AUTHORIZATION) String auth,
                                      @RequestParam(required = false) Category category) {
        Long userId = authService.resolveUserId(auth);
        return clothesService.list(userId, category).stream()
                .map(ClothesResponse::of)
                .toList();
    }

    /**
     * 옷 사진 업로드 → AI 분석 → 옷별로 저장(미확정). 한 사진에서 여러 벌(상의+하의 등)이 나오면 배열로 돌려준다.
     * 사람이 2명 이상이면 422, 오늘 분석 한도를 넘으면 429.
     */
    @PostMapping(consumes = "multipart/form-data")
    @ResponseStatus(HttpStatus.CREATED)
    public List<ClothesResponse> upload(@RequestHeader(HttpHeaders.AUTHORIZATION) String auth,
                                        @RequestParam("image") MultipartFile image,
                                        @RequestParam(required = false) Category category,
                                        @RequestParam(required = false) String color,
                                        @RequestParam(required = false) String season) {
        Long userId = authService.resolveUserId(auth);
        return clothesService.register(userId, image, category, color, season).stream()
                .map(ClothesResponse::of)
                .toList();
    }

    /** 캐릭터에 입힐 옷 그림. 없으면 이때 AI 로 그린다(10초 안팎). */
    @PostMapping("/{id}/garment")
    public Map<String, String> garment(@RequestHeader(HttpHeaders.AUTHORIZATION) String auth,
                                       @PathVariable Long id) {
        Long userId = authService.resolveUserId(auth);
        return Map.of("garmentSvg", garmentService.garmentFor(userId, id));
    }

    /** 옷 하나만 담은 상품 이미지를 만든다(20초 안팎). 다시 부르면 새로 만든다. */
    @PostMapping("/{id}/product")
    public Map<String, String> createProduct(@RequestHeader(HttpHeaders.AUTHORIZATION) String auth,
                                             @PathVariable Long id) {
        Long userId = authService.resolveUserId(auth);
        return Map.of("cutoutUrl", productService.create(userId, id));
    }

    /** 만든 상품 이미지를 버리고 원본 사진을 쓴다. */
    @DeleteMapping("/{id}/product")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeProduct(@RequestHeader(HttpHeaders.AUTHORIZATION) String auth,
                              @PathVariable Long id) {
        Long userId = authService.resolveUserId(auth);
        productService.remove(userId, id);
    }

    /** 카테고리 확정 / 색상·계절 태그 수정. */
    @PatchMapping("/{id}")
    public ClothesResponse patch(@RequestHeader(HttpHeaders.AUTHORIZATION) String auth,
                                 @PathVariable Long id,
                                 @RequestBody ClothesPatchRequest req) {
        Long userId = authService.resolveUserId(auth);
        return ClothesResponse.of(clothesService.patch(userId, id, req));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@RequestHeader(HttpHeaders.AUTHORIZATION) String auth,
                       @PathVariable Long id) {
        Long userId = authService.resolveUserId(auth);
        clothesService.delete(userId, id);
    }
}
