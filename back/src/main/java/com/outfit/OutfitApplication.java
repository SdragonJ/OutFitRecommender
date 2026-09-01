package com.outfit;

import com.outfit.config.OutfitProperties;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;

@SpringBootApplication
@EnableConfigurationProperties(OutfitProperties.class)
public class OutfitApplication {

    public static void main(String[] args) {
        SpringApplication.run(OutfitApplication.class, args);
    }
}
