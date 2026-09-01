package com.outfit;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest
@ActiveProfiles("test")
class OutfitApplicationTests {

    @Test
    void contextLoads() {
        // test 프로파일(H2)로 컨텍스트가 뜨는지 확인 — 엔티티/리포지토리 매핑 검증
    }
}
