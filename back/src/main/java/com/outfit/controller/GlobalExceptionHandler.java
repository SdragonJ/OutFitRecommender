package com.outfit.controller;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingRequestHeaderException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;
import java.util.stream.Collectors;

@RestControllerAdvice
public class GlobalExceptionHandler {

    /** 인증 헤더 누락 → 401. */
    @ExceptionHandler(MissingRequestHeaderException.class)
    public ResponseEntity<Map<String, Object>> handleMissingHeader(MissingRequestHeaderException ex) {
        if ("Authorization".equalsIgnoreCase(ex.getHeaderName())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error", "unauthorized", "message", "Authorization 헤더가 필요합니다"));
        }
        return ResponseEntity.badRequest()
                .body(Map.of("error", "bad_request", "message", "필수 헤더 누락: " + ex.getHeaderName()));
    }

    /** {@code @Valid} 실패 → 400 + 필드별 메시지. */
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> handleValidation(MethodArgumentNotValidException ex) {
        String detail = ex.getBindingResult().getFieldErrors().stream()
                .map(fe -> fe.getField() + ": " + fe.getDefaultMessage())
                .collect(Collectors.joining(", "));
        return ResponseEntity.badRequest()
                .body(Map.of("error", "invalid_request", "message", detail));
    }

    /**
     * {@link ResponseStatusException} 의 사유를 {@code message} 로 내려준다.
     * (Spring Boot 기본 설정은 보안상 message 를 숨기므로, 앱이 "왜 거절됐는지" 를 보여 주려면 직접 만들어야 한다.)
     */
    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, Object>> handleStatus(ResponseStatusException ex) {
        String reason = ex.getReason() == null ? "" : ex.getReason();
        return ResponseEntity.status(ex.getStatusCode())
                .body(Map.of("error", "request_failed", "message", reason));
    }
}
