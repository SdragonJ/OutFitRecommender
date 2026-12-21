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
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.UpdateTimestamp;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * 등록된 옷 1벌. 사진 원본은 S3, 여기엔 URL·태그만.
 * 카테고리는 "AI 제안(aiCategory) + 사용자 확정(category, confirmed=Y)".
 */
@Entity
@Table(name = "clothes", indexes = @Index(
        name = "idx_clothes_user_category", columnList = "user_id, category"))
@Getter
@Setter
@NoArgsConstructor
public class Clothes {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    /** 사용자 확정 카테고리. 미확정이면 null. */
    @Enumerated(EnumType.STRING)
    @Column(length = 10)
    private Category category;

    @Column(name = "image_url", nullable = false, length = 500)
    private String imageUrl;

    @Column(length = 30)
    private String color;

    @Enumerated(EnumType.STRING)
    @Column(length = 10)
    private Season season;

    /** Vision API 가 제안한 카테고리 (참고용). */
    @Enumerated(EnumType.STRING)
    @Column(name = "ai_category", length = 10)
    private Category aiCategory;

    @Column(name = "ai_confidence", precision = 4, scale = 3)
    private BigDecimal aiConfidence;

    /** 'Y' / 'N' — 사용자 확정 여부. */
    @JdbcTypeCode(SqlTypes.CHAR) // DB 컬럼이 CHAR(1) 이라 validate 통과용
    @Column(nullable = false, length = 1)
    private String confirmed = "N";

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    public boolean isConfirmed() {
        return "Y".equalsIgnoreCase(confirmed);
    }
}
