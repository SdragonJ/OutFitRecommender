package com.outfit.repository;

import com.outfit.domain.Category;
import com.outfit.domain.Clothes;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ClothesRepository extends JpaRepository<Clothes, Long> {

    boolean existsByImageUrl(String imageUrl);

    List<Clothes> findByUserIdOrderByCreatedAtDesc(Long userId);

    List<Clothes> findByUserIdAndCategoryOrderByCreatedAtDesc(Long userId, Category category);

    /** 추천 로직용 — 사용자 확정된 옷만. */
    List<Clothes> findByUserIdAndConfirmedAndCategory(Long userId, String confirmed, Category category);
}
