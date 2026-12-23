package com.outfit.repository;

import com.outfit.domain.RecommendationItem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface RecommendationItemRepository extends JpaRepository<RecommendationItem, Long> {

    List<RecommendationItem> findByRecommendationIdOrderBySetNoAscSlotAsc(Long recommendationId);

    /** 옷을 지우기 전에 이 옷이 들어간 추천 기록 항목을 지운다 (FK 때문에 안 지우면 옷 삭제가 막힌다). */
    void deleteByClothesId(Long clothesId);
}
