package com.outfit.service;

/**
 * 소셜 로그인 1종 → 토큰 발급, 이후 요청 인증.
 * 로그인 종류(kakao/google 등)와 토큰 방식(JWT 등)은 미정 — PROJECT_GOALS.md §5.
 */
public interface AuthService {

    record LoginResult(String token, Long userId, String nickname) {
    }

    /** provider 별 accessToken 을 검증하고 우리 서비스 토큰을 발급. 필요 시 users 에 신규 생성. */
    LoginResult login(String provider, String accessToken);

    /** {@code Authorization: Bearer <token>} 값에서 userId 를 복원. 실패 시 예외. */
    Long resolveUserId(String bearerToken);
}
