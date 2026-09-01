package com.outfit.service;

import com.outfit.domain.User;
import com.outfit.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

/**
 * 실제 소셜 로그인 붙이기 전까지 쓰는 임시 구현.
 * accessToken 을 그대로 provider_uid 로 취급해 users 를 찾거나 만들고,
 * {@code stub.<userId>} 형태의 불투명 토큰을 발급한다. (보안용 아님 — 데모 흐름 완성용)
 *
 * 실제 구현 시:
 *  - provider 별로 accessToken 을 제공사 API 로 검증해 provider_uid·nickname 획득
 *  - 우리 토큰은 JWT 서명(outfit.auth.jwt-secret) + 만료(token-ttl-minutes)
 */
@Service
public class StubAuthService implements AuthService {

    private static final Logger log = LoggerFactory.getLogger(StubAuthService.class);
    private static final String PREFIX = "stub.";

    private final UserRepository users;

    public StubAuthService(UserRepository users) {
        this.users = users;
    }

    @Override
    public LoginResult login(String provider, String accessToken) {
        if (provider == null || provider.isBlank() || accessToken == null || accessToken.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "provider 와 accessToken 은 필수입니다");
        }
        String providerUid = accessToken.trim();
        User user = users.findByProviderAndProviderUid(provider, providerUid)
                .orElseGet(() -> users.save(new User(provider, providerUid, provider + "_user")));
        log.debug("[stub-auth] login provider={} userId={}", provider, user.getId());
        return new LoginResult(PREFIX + user.getId(), user.getId(), user.getNickname());
    }

    @Override
    public Long resolveUserId(String bearerToken) {
        String token = strip(bearerToken);
        if (token == null || !token.startsWith(PREFIX)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 토큰이 없거나 형식이 잘못되었습니다");
        }
        try {
            return Long.parseLong(token.substring(PREFIX.length()));
        } catch (NumberFormatException e) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 토큰이 잘못되었습니다");
        }
    }

    private static String strip(String header) {
        if (header == null) {
            return null;
        }
        String h = header.trim();
        return h.regionMatches(true, 0, "Bearer ", 0, 7) ? h.substring(7).trim() : h;
    }
}
