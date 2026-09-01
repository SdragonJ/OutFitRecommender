package com.outfit.repository;

import com.outfit.domain.RecommendationItem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface RecommendationItemRepository extends JpaRepository<RecommendationItem, Long> {

    List<RecommendationItem> findByRecommendationIdOrderBySetNoAscSlotAsc(Long recommendationId);
}
