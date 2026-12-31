package com.outfit.controller;

import com.outfit.service.AuthService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/** 코디 조합에 남긴 메시지. 빈 메시지를 저장하면 지운다. */
@RestController
@RequestMapping("/api/memos")
public class MemoController {

    private static final int MAX_LENGTH = 100;

    private final JdbcTemplate jdbc;
    private final AuthService authService;

    public MemoController(JdbcTemplate jdbc, AuthService authService) {
        this.jdbc = jdbc;
        this.authService = authService;
    }

    @GetMapping
    public Map<String, String> get(@RequestHeader(HttpHeaders.AUTHORIZATION) String auth,
                                   @RequestParam List<Long> clothesIds,
                                   @RequestParam String character) {
        Long userId = authService.resolveUserId(auth);
        List<String> found = jdbc.queryForList(
                "SELECT message FROM outfit_memo WHERE user_id = ? AND character_id = ? AND clothes_ids = ?",
                String.class, userId, character, key(clothesIds, character));
        return Map.of("message", found.isEmpty() ? "" : found.get(0));
    }

    @PutMapping
    public void set(@RequestHeader(HttpHeaders.AUTHORIZATION) String auth,
                    @RequestParam List<Long> clothesIds,
                    @RequestParam String character,
                    @RequestBody Map<String, String> body) {
        Long userId = authService.resolveUserId(auth);
        String key = key(clothesIds, character);
        String message = body.getOrDefault("message", "").strip();
        if (message.length() > MAX_LENGTH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "메시지는 " + MAX_LENGTH + "자까지예요.");
        }
        jdbc.update("DELETE FROM outfit_memo WHERE user_id = ? AND character_id = ? AND clothes_ids = ?",
                userId, character, key);
        if (!message.isEmpty()) {
            jdbc.update("INSERT INTO outfit_memo (user_id, character_id, clothes_ids, message) VALUES (?, ?, ?, ?)",
                    userId, character, key, message);
        }
    }

    private static String key(List<Long> clothesIds, String character) {
        if (clothesIds.isEmpty() || clothesIds.size() > 4 || !List.of("A", "B", "C", "D").contains(character)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "코디가 올바르지 않아요.");
        }
        return clothesIds.stream().sorted().map(String::valueOf).collect(Collectors.joining(","));
    }
}
