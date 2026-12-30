package com.outfit.service;

import com.outfit.domain.Category;
import com.outfit.domain.Clothes;
import com.outfit.domain.Recommendation;
import com.outfit.domain.RecommendationItem;
import com.outfit.domain.Target;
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

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * 규칙 점수 기반 코디 추천 (FEATURE_SPEC §4). 확정된 옷만 쓰고, 점수 계산은 {@link OutfitScorer},
 * 숫자는 {@link ScoringRules} 에 있다. 상위 3세트까지 저장해서 돌려준다.
 */
@Service
public class RecommendationService {

    private static final int MAX_SETS = 2;
    private static final double DEFAULT_LAT = 37.5665;   // 서울시청
    private static final double DEFAULT_LON = 126.9780;

    private final ClothesRepository clothesRepo;
    private final RecommendationRepository recoRepo;
    private final RecommendationItemRepository itemRepo;
    private final WeatherService weather;
    private final OutfitImageService outfitImages;

    public RecommendationService(ClothesRepository clothesRepo,
                                 RecommendationRepository recoRepo,
                                 RecommendationItemRepository itemRepo,
                                 WeatherService weather,
                                 OutfitImageService outfitImages) {
        this.clothesRepo = clothesRepo;
        this.recoRepo = recoRepo;
        this.itemRepo = itemRepo;
        this.weather = weather;
        this.outfitImages = outfitImages;
    }

    @Transactional
    public RecommendationResponse recommend(Long userId, RecommendationRequest req) {
        if (req.place() == null || req.place().isBlank() || req.mood() == null || req.mood().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "place 와 mood 는 필수입니다");
        }

        double lat = req.lat() != null ? req.lat() : DEFAULT_LAT;
        double lon = req.lon() != null ? req.lon() : DEFAULT_LON;
        WeatherService.Weather w = weather.current(lat, lon);

        List<Clothes> tops = confirmed(userId, Category.TOP, req.gender());
        List<Clothes> bottoms = confirmed(userId, Category.BOTTOM, req.gender());
        List<Clothes> shoes = confirmed(userId, Category.SHOES, req.gender());
        List<Clothes> outers = confirmed(userId, Category.OUTER, req.gender());

        // 신발은 선택: 없어도 상의+하의만으로 추천한다 (신발 사진을 안 올리는 경우가 많아서).
        if (tops.isEmpty() || bottoms.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "추천에 필요한 옷이 부족합니다 (선택한 성별 또는 공용 상의·하의 각 1벌 이상 필요)");
        }
        String weatherText = w == null ? null
                : w.description() + (req.lat() == null || req.lon() == null ? " (서울)" : "");

        // 이번 기록을 저장하기 전에 최근 추천에 나온 옷을 모은다 (같은 옷만 반복되지 않게 감점).
        Set<Long> recent = recoRepo.findTop3ByUserIdOrderByIdDesc(userId).stream()
                .flatMap(r -> itemRepo.findByRecommendationIdOrderBySetNoAscSlotAsc(r.getId()).stream())
                .map(RecommendationItem::getClothesId)
                .collect(Collectors.toSet());
        int month = LocalDate.now().getMonthValue();
        OutfitScorer.Context context = new OutfitScorer.Context(
                req.place(), req.mood(),
                w == null ? null : w.feelsLike(),
                w != null && w.rain(),
                w != null && w.wideRange(),
                month >= 11 || month <= 3,
                recent,
                shownPairs(userId, req.seen()),
                req.prefs(),
                req.character() == null ? Set.of() : outfitImages.savedCombos(userId, req.character()),
                req.style());

        Recommendation reco = new Recommendation();
        reco.setUserId(userId);
        reco.setPlace(req.place());
        reco.setMood(req.mood());
        if (w != null) {
            reco.setWeatherTemp(w.temp());
            reco.setWeatherDesc(weatherText);
        }
        reco = recoRepo.save(reco);

        List<RecommendationItem> items = new ArrayList<>();
        List<SetDto> sets = new ArrayList<>();
        int setNo = 0;
        List<Map<Category, Clothes>> outfits =
                OutfitScorer.recommend(tops, bottoms, outers, shoes, context, MAX_SETS);
        if (outfits.isEmpty()) {
            // 예외로 트랜잭션이 되돌려지므로 위에서 저장한 기록은 남지 않는다.
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "더 보여 드릴 조합이 없어요. 옷을 더 등록하면 조합이 늘어나요.");
        }
        for (Map<Category, Clothes> outfit : outfits) {
            setNo++;
            List<ItemDto> itemDtos = new ArrayList<>();
            for (Map.Entry<Category, Clothes> e : outfit.entrySet()) {
                addItem(items, itemDtos, reco.getId(), setNo, e.getKey(), e.getValue());
            }
            sets.add(new SetDto(setNo, itemDtos));
        }
        itemRepo.saveAll(items);

        return new RecommendationResponse(
                reco.getId(),
                w == null ? null : new WeatherDto(w.temp(), weatherText),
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
            ClothesRef ref = c != null ? new ClothesRef(c.getId(), c.getImageUrl(), c.getCutoutUrl(), c.getGarmentSvg(), c.getSubType(), c.getWarmth(), c.getTarget())
                    : new ClothesRef(it.getClothesId(), null, null, null, null, null, null);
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

    /** 이미 본 추천(내 것만)에 나온 상의+하의 조합. */
    private Set<String> shownPairs(Long userId, List<Long> seen) {
        Set<String> pairs = new HashSet<>();
        if (seen == null) {
            return pairs;
        }
        for (Recommendation r : recoRepo.findAllById(seen)) {
            if (!r.getUserId().equals(userId)) {
                continue;
            }
            Map<Integer, Map<Category, Long>> bySet = new HashMap<>();
            for (RecommendationItem it : itemRepo.findByRecommendationIdOrderBySetNoAscSlotAsc(r.getId())) {
                bySet.computeIfAbsent(it.getSetNo(), k -> new EnumMap<>(Category.class))
                        .put(it.getSlot(), it.getClothesId());
            }
            bySet.values().forEach(s -> pairs.add(OutfitScorer.pairKey(s.get(Category.TOP), s.get(Category.BOTTOM))));
        }
        return pairs;
    }

    private void addItem(List<RecommendationItem> sink, List<ItemDto> dtoSink,
                         Long recoId, int setNo, Category slot, Clothes clothes) {
        sink.add(new RecommendationItem(recoId, setNo, clothes.getId(), slot));
        dtoSink.add(new ItemDto(slot, new ClothesRef(clothes.getId(), clothes.getImageUrl(), clothes.getCutoutUrl(), clothes.getGarmentSvg(),
                clothes.getSubType(), clothes.getWarmth(), clothes.getTarget())));
    }

    private List<Clothes> confirmed(Long userId, Category category, Target gender) {
        return clothesRepo.findByUserIdAndConfirmedAndCategory(userId, "Y", category).stream()
                .filter(c -> c.getTarget().fits(gender))
                .toList();
    }
}
