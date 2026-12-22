package com.outfit.service;

import com.outfit.domain.Category;
import com.outfit.domain.Clothes;
import com.outfit.domain.Recommendation;
import com.outfit.domain.RecommendationItem;
import com.outfit.dto.RecommendationDtos.ClothesRef;
import com.outfit.dto.RecommendationDtos.ItemDto;
import com.outfit.dto.RecommendationDtos.RecommendationRequest;
import com.outfit.dto.RecommendationDtos.RecommendationResponse;
import com.outfit.dto.RecommendationDtos.SetDto;
import com.outfit.dto.RecommendationDtos.WeatherDto;
import com.outfit.repository.ClothesRepository;
import com.outfit.repository.RecommendationItemRepository;
import com.outfit.repository.RecommendationRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * 규칙 기반 코디 조합 (MVP). LLM 호출은 확장 단계 — PROJECT_GOALS.md §5.
 *
 * 규칙(초안):
 *  - 확정된(confirmed='Y') 옷만 사용
 *  - 한 세트 = TOP + BOTTOM + SHOES (+ 기온 15℃ 이하이면 OUTER)
 *  - 인덱스를 회전시켜 최대 3세트까지 서로 다른 조합 생성
 */
@Service
public class RecommendationService {

    private static final int MAX_SETS = 3;
    private static final int OUTER_TEMP_THRESHOLD = 15;
    private static final double DEFAULT_LAT = 37.5665;   // 서울시청
    private static final double DEFAULT_LON = 126.9780;

    private final ClothesRepository clothesRepo;
    private final RecommendationRepository recoRepo;
    private final RecommendationItemRepository itemRepo;
    private final WeatherService weather;

    public RecommendationService(ClothesRepository clothesRepo,
                                 RecommendationRepository recoRepo,
                                 RecommendationItemRepository itemRepo,
                                 WeatherService weather) {
        this.clothesRepo = clothesRepo;
        this.recoRepo = recoRepo;
        this.itemRepo = itemRepo;
        this.weather = weather;
    }

    @Transactional
    public RecommendationResponse recommend(Long userId, RecommendationRequest req) {
        if (req.place() == null || req.place().isBlank() || req.mood() == null || req.mood().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "place 와 mood 는 필수입니다");
        }

        double lat = req.lat() != null ? req.lat() : DEFAULT_LAT;
        double lon = req.lon() != null ? req.lon() : DEFAULT_LON;
        WeatherService.Weather w = weather.current(lat, lon);

        List<Clothes> tops = confirmed(userId, Category.TOP);
        List<Clothes> bottoms = confirmed(userId, Category.BOTTOM);
        List<Clothes> shoes = confirmed(userId, Category.SHOES);
        List<Clothes> outers = confirmed(userId, Category.OUTER);

        // 신발은 선택: 없어도 상의+하의만으로 추천한다 (신발 사진을 안 올리는 경우가 많아서).
        if (tops.isEmpty() || bottoms.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "추천에 필요한 옷이 부족합니다 (상의·하의 각 1벌 이상 확정 필요)");
        }
        boolean withOuter = w.temp() <= OUTER_TEMP_THRESHOLD && !outers.isEmpty();

        Recommendation reco = new Recommendation();
        reco.setUserId(userId);
        reco.setPlace(req.place());
        reco.setMood(req.mood());
        reco.setWeatherTemp(w.temp());
        reco.setWeatherDesc(w.description());
        reco = recoRepo.save(reco);

        int setCount = Math.min(MAX_SETS, maxDistinct(tops, bottoms, shoes));
        List<RecommendationItem> items = new ArrayList<>();
        List<SetDto> sets = new ArrayList<>();

        for (int i = 0; i < setCount; i++) {
            int setNo = i + 1;
            List<ItemDto> itemDtos = new ArrayList<>();

            addItem(items, itemDtos, reco.getId(), setNo, Category.TOP, tops.get(i % tops.size()));
            addItem(items, itemDtos, reco.getId(), setNo, Category.BOTTOM, bottoms.get(i % bottoms.size()));
            if (!shoes.isEmpty()) {
                addItem(items, itemDtos, reco.getId(), setNo, Category.SHOES, shoes.get(i % shoes.size()));
            }
            if (withOuter) {
                addItem(items, itemDtos, reco.getId(), setNo, Category.OUTER, outers.get(i % outers.size()));
            }
            sets.add(new SetDto(setNo, itemDtos));
        }
        itemRepo.saveAll(items);

        return new RecommendationResponse(
                reco.getId(),
                new WeatherDto(w.temp(), w.description()),
                sets);
    }

    /** 지난 추천 결과 조회 ({@code GET /api/recommendations/{id}}). */
    @Transactional(readOnly = true)
    public RecommendationResponse get(Long userId, Long recommendationId) {
        Recommendation reco = recoRepo.findById(recommendationId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "추천 내역을 찾을 수 없습니다"));
        if (!reco.getUserId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "내 추천 내역이 아닙니다");
        }

        List<RecommendationItem> items = itemRepo.findByRecommendationIdOrderBySetNoAscSlotAsc(recommendationId);
        Map<Long, Clothes> clothesById = clothesRepo.findAllById(
                        items.stream().map(RecommendationItem::getClothesId).distinct().toList())
                .stream().collect(Collectors.toMap(Clothes::getId, c -> c));

        Map<Integer, List<ItemDto>> bySet = new java.util.LinkedHashMap<>();
        for (RecommendationItem it : items) {
            Clothes c = clothesById.get(it.getClothesId());
            ClothesRef ref = c != null ? new ClothesRef(c.getId(), c.getImageUrl()) : new ClothesRef(it.getClothesId(), null);
            bySet.computeIfAbsent(it.getSetNo(), k -> new ArrayList<>()).add(new ItemDto(it.getSlot(), ref));
        }
        List<SetDto> sets = bySet.entrySet().stream()
                .map(e -> new SetDto(e.getKey(), e.getValue()))
                .toList();

        WeatherDto weatherDto = reco.getWeatherTemp() != null
                ? new WeatherDto(reco.getWeatherTemp(), reco.getWeatherDesc())
                : null;
        return new RecommendationResponse(reco.getId(), weatherDto, sets);
    }

    private void addItem(List<RecommendationItem> sink, List<ItemDto> dtoSink,
                         Long recoId, int setNo, Category slot, Clothes clothes) {
        sink.add(new RecommendationItem(recoId, setNo, clothes.getId(), slot));
        dtoSink.add(new ItemDto(slot, new ClothesRef(clothes.getId(), clothes.getImageUrl())));
    }

    private List<Clothes> confirmed(Long userId, Category category) {
        return clothesRepo.findByUserIdAndConfirmedAndCategory(userId, "Y", category);
    }

    /** 서로 다른 조합을 만들 수 있는 세트 수의 상한 (비어 있는 목록은 무시). */
    private int maxDistinct(List<?> a, List<?> b, List<?> c) {
        return Math.max(1, Math.max(a.size(), Math.max(b.size(), c.size())));
    }
}
