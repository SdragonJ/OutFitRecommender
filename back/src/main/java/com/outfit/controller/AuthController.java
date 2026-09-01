package com.outfit.controller;

import com.outfit.dto.AuthDtos.LoginRequest;
import com.outfit.dto.AuthDtos.LoginResponse;
import com.outfit.dto.AuthDtos.UserDto;
import com.outfit.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    /** 소셜 로그인 → 토큰 발급. 현재는 StubAuthService (accessToken 을 그대로 신원으로 사용). */
    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest req) {
        AuthService.LoginResult r = authService.login(req.provider(), req.accessToken());
        return new LoginResponse(r.token(), new UserDto(r.userId(), r.nickname()));
    }
}
