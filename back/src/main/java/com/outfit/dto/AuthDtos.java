package com.outfit.dto;

import jakarta.validation.constraints.NotBlank;

/** {@code POST /api/auth/login} 요청/응답. */
public final class AuthDtos {

    private AuthDtos() {
    }

    public record LoginRequest(
            @NotBlank String provider,
            @NotBlank String accessToken
    ) {
    }

    public record UserDto(Long id, String nickname) {
    }

    public record LoginResponse(String token, UserDto user) {
    }
}
