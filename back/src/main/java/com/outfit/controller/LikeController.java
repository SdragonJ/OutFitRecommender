package com.outfit.controller;

import com.outfit.service.AuthService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/** 좋아요한 코디. 선호 코디 추천은 여기 저장한 조합만 보여 준다. */
@RestController
@RequestMapping("/api/likes")
public class LikeController {

    private final JdbcTemplate jdbc;
    private final AuthService authService;

    public LikeController(JdbcTemplate jdbc, AuthService authService) {
        this.jdbc = jdbc;
        this.authService = authService;
    }

    /** 이 캐릭터로 좋아요한 조합 (최신 것부터). 옷이 하나라도 지워진 조합은 빼고 준다. */
    @GetMapping
    public List<List<Long>> list(@RequestHeader(HttpHeaders.AUTHORIZATION) String auth,
                                 @RequestParam String character) {
        Long userId = authService.resolveUserId(auth);
        Set<Long> mine = new HashSet<>(jdbc.queryForList("SELECT id FROM clothes WHERE user_id = ?", Long.class, userId));
        return jdbc.queryForList(
                        "SELECT clothes_ids FROM outfit_like WHERE user_id = ? AND character_id = ? ORDER BY created_at DESC",
                        String.class, userId, character).stream()
                .map(ids -> Arrays.stream(ids.split(",")).map(Long::valueOf).toList())
                .filter(mine::containsAll)
                .toList();
    }

    @PutMapping
    public void set(@RequestHeader(HttpHeaders.AUTHORIZATION) String auth,
                    @RequestParam List<Long> clothesIds,
                    @RequestParam String character,
                    @RequestParam boolean liked) {
        Long userId = authService.resolveUserId(auth);
        if (clothesIds.isEmpty() || clothesIds.size() > 4 || !List.of("A", "B", "C", "D").contains(character)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "좋아요할 코디가 올바르지 않아요.");
        }
        String key = clothesIds.stream().sorted().map(String::valueOf).collect(Collectors.joining(","));
        jdbc.update("DELETE FROM outfit_like WHERE user_id = ? AND character_id = ? AND clothes_ids = ?",
                userId, character, key);
        if (liked) {
            jdbc.update("INSERT INTO outfit_like (user_id, character_id, clothes_ids) VALUES (?, ?, ?)",
                    userId, character, key);
        }
    }
}
