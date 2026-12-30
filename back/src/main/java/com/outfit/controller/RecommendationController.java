package com.outfit.controller;

import com.outfit.dto.RecommendationDtos;
import com.outfit.dto.RecommendationDtos.RecommendationRequest;
import com.outfit.dto.RecommendationDtos.RecommendationResponse;
import com.outfit.service.AuthService;
import com.outfit.service.OutfitImageService;
import com.outfit.service.RecommendationService;
import org.springframework.http.HttpHeaders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/recommendations")
public class RecommendationController {

    private final RecommendationService recommendationService;
    private final AuthService authService;
    private final OutfitImageService outfitImageService;

    public RecommendationController(RecommendationService recommendationService, AuthService authService,
                                    OutfitImageService outfitImageService) {
        this.outfitImageService = outfitImageService;
        this.recommendationService = recommendationService;
        this.authService = authService;
    }

    /** 상황·분위기로 코디 1~3세트 추천 (규칙 기반). */
    @PostMapping
    public RecommendationResponse recommend(@RequestHeader(HttpHeaders.AUTHORIZATION) String auth,
                                            @RequestBody RecommendationRequest req) {
        Long userId = authService.resolveUserId(auth);
        return recommendationService.recommend(userId, req);
    }

    /** 코디를 캐릭터에 입힌 이미지 (처음 한 번만 생성). */
    @PostMapping("/{id}/image")
    public Map<String, String> image(@RequestHeader(HttpHeaders.AUTHORIZATION) String auth,
                                     @PathVariable Long id,
                                     @RequestParam int setNo,
                                     @RequestParam String character) {
        Long userId = authService.resolveUserId(auth);
        return Map.of("imageUrl", outfitImageService.imageFor(userId, id, setNo, character));
    }

    /** 추천 결과에서 벗기거나 바꾼 옷 조합의 착용 이미지. */
    @PostMapping("/image")
    public Map<String, String> customImage(@RequestHeader(HttpHeaders.AUTHORIZATION) String auth,
                                           @RequestParam List<Long> clothesIds,
                                           @RequestParam String character,
                                           @RequestParam(defaultValue = "false") boolean cachedOnly,
                                           @RequestParam(defaultValue = "") String hair) {
        Long userId = authService.resolveUserId(auth);
        return Map.of("imageUrl", outfitImageService.imageForClothes(userId, clothesIds, character, cachedOnly, hair));
    }

    /** 코디 보관함. */
    @GetMapping("/saved")
    public List<RecommendationDtos.SavedOutfit> saved(@RequestHeader(HttpHeaders.AUTHORIZATION) String auth,
                                                      @RequestParam String character,
                                                      @RequestParam(defaultValue = "false") boolean today) {
        return outfitImageService.saved(authService.resolveUserId(auth), character, today);
    }

    /** 코디 보관함에서 선택 삭제. 본문은 지울 이미지 주소 목록. */
    @PostMapping("/saved/delete")
    public void deleteSaved(@RequestHeader(HttpHeaders.AUTHORIZATION) String auth,
                            @RequestBody List<String> imageUrls) {
        outfitImageService.deleteSaved(authService.resolveUserId(auth), imageUrls);
    }

    /** 첫 화면용: 가장 최근 착용 이미지. 아직 없으면 imageUrl 이 빈 문자열. */
    @GetMapping("/home-image")
    public Map<String, String> homeImage(@RequestHeader(HttpHeaders.AUTHORIZATION) String auth,
                                         @RequestParam String character) {
        String url = outfitImageService.latest(authService.resolveUserId(auth), character);
        return Map.of("imageUrl", url == null ? "" : url);
    }

    /** 지난 추천 결과 조회. */
    @GetMapping("/{id}")
    public RecommendationResponse get(@RequestHeader(HttpHeaders.AUTHORIZATION) String auth,
                                      @PathVariable Long id) {
        Long userId = authService.resolveUserId(auth);
        return recommendationService.get(userId, id);
    }
}
