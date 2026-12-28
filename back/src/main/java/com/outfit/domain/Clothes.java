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

    /** 배경을 지운 옷 PNG(투명 배경). 배경 제거 실패/비활성이면 null → imageUrl 을 쓴다. */
    @Column(name = "cutout_url", length = 500)
    private String cutoutUrl;

    /** 사진 속 옷 위치 "x1,y1,x2,y2" (0~1 비율). 한 사진의 옷들은 imageUrl 을 함께 쓴다. */
    @Column(name = "photo_box", length = 40)
    private String photoBox;

    /** 캐릭터에 입히는 옷 그림(SVG 조각, {@code <svg>} 태그 없음). 아직 안 그렸으면 null. (D15) */
    @Column(name = "garment_svg", columnDefinition = "MEDIUMTEXT")
    private String garmentSvg;

    @Column(length = 30)
    private String color;

    /** 세부 종류 (셔츠, 니트, 슬랙스 ...). */
    @Column(name = "sub_type", length = 30)
    private String subType;

    @Enumerated(EnumType.STRING)
    @Column(length = 10)
    private Pattern pattern;

    /** 두께 1(아주 얇음)~5(패딩급). 날씨 점수에 쓴다. */
    @JdbcTypeCode(SqlTypes.TINYINT)
    private Integer warmth;

    /** 격식 1(운동복)~5(정장). 상황 점수에 쓴다. */
    @JdbcTypeCode(SqlTypes.TINYINT)
    private Integer formality;

    @Enumerated(EnumType.STRING)
    @Column(length = 10)
    private Season season;

    /** 착용 대상. AI 가 제안하고 사용자가 고친다. */
    @Enumerated(EnumType.STRING)
    @Column(name = "wear_target", nullable = false, length = 10)
    private Target target = Target.UNISEX;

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
