package com.outfit.controller;

import com.outfit.dto.RecommendationDtos.RecommendationRequest;
import com.outfit.dto.RecommendationDtos.RecommendationResponse;
import com.outfit.service.AuthService;
import com.outfit.service.RecommendationService;
import org.springframework.http.HttpHeaders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/recommendations")
public class RecommendationController {

    private final RecommendationService recommendationService;
    private final AuthService authService;

    public RecommendationController(RecommendationService recommendationService, AuthService authService) {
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

    /** 지난 추천 결과 조회. */
    @GetMapping("/{id}")
    public RecommendationResponse get(@RequestHeader(HttpHeaders.AUTHORIZATION) String auth,
                                      @PathVariable Long id) {
        Long userId = authService.resolveUserId(auth);
        return recommendationService.get(userId, id);
    }
}
