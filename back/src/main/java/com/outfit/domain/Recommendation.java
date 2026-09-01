package com.outfit.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

/**
 * 추천 요청 1건 (상황·분위기·조회된 날씨).
 * 결과 옷들은 {@link RecommendationItem} 에 recommendation_id 로 연결 (raw FK, MVP 단순화).
 */
@Entity
@Table(name = "recommendation", indexes = @Index(
        name = "idx_recommendation_user", columnList = "user_id, created_at"))
@Getter
@Setter
@NoArgsConstructor
public class Recommendation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(nullable = false, length = 20)
    private String place;

    @Column(nullable = false, length = 20)
    private String mood;

    @Column(name = "weather_temp")
    private Integer weatherTemp;

    @Column(name = "weather_desc", length = 50)
    private String weatherDesc;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;
}
