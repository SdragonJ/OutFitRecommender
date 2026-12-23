package com.outfit.repository;

import com.outfit.domain.Recommendation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface RecommendationRepository extends JpaRepository<Recommendation, Long> {

    /** 최근 착용 감점용: 이 사용자의 최근 추천 3건. */
    List<Recommendation> findTop3ByUserIdOrderByIdDesc(Long userId);
}
