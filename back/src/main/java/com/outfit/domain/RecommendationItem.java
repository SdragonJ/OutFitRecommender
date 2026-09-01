package com.outfit.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** 추천 결과 옷 1개 (세트 번호 + 슬롯). 한 세트에서 슬롯당 옷 1개. */
@Entity
@Table(name = "recommendation_item",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_reco_item_slot", columnNames = {"recommendation_id", "set_no", "slot"}),
        indexes = @Index(name = "idx_reco_item_clothes", columnList = "clothes_id"))
@Getter
@Setter
@NoArgsConstructor
public class RecommendationItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "recommendation_id", nullable = false)
    private Long recommendationId;

    @Column(name = "set_no", nullable = false)
    private int setNo;

    @Column(name = "clothes_id", nullable = false)
    private Long clothesId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Category slot;

    public RecommendationItem(Long recommendationId, int setNo, Long clothesId, Category slot) {
        this.recommendationId = recommendationId;
        this.setNo = setNo;
        this.clothesId = clothesId;
        this.slot = slot;
    }
}
