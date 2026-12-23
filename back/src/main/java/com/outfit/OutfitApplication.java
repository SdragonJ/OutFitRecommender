package com.outfit;

import com.outfit.config.OutfitProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.event.EventListener;

@SpringBootApplication
@EnableConfigurationProperties(OutfitProperties.class)
public class OutfitApplication {

    private static final Logger log = LoggerFactory.getLogger(OutfitApplication.class);

    public static void main(String[] args) {
        SpringApplication.run(OutfitApplication.class, args);
    }

    /** 서버가 요청을 받을 준비가 끝나면 터미널에 표시한다. */
    @EventListener
    public void onReady(ApplicationReadyEvent event) {
        String port = event.getApplicationContext().getEnvironment().getProperty("local.server.port");
        log.info("""

                ==================================================
                  BACKEND STARTED - 백엔드 기동 완료 (http://localhost:{})
                  서버를 끄려면 Ctrl + C
                ==================================================
                """, port);
    }
}
