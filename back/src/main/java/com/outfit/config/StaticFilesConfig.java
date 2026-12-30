package com.outfit.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.http.CacheControl;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.nio.file.Paths;
import java.time.Duration;

/**
 * 로컬 저장소({@code outfit.storage.type=local})에 올린 옷 사진을
 * {@code /files/**} 로 정적 서빙한다. S3 를 쓰면 이 설정은 사실상 놀게 된다.
 */
@Configuration
public class StaticFilesConfig implements WebMvcConfigurer {

    private final String localDir;

    public StaticFilesConfig(OutfitProperties props) {
        this.localDir = Paths.get(props.getStorage().getLocalDir())
                .toAbsolutePath().normalize().toString();
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        registry.addResourceHandler("/files/**")
                .addResourceLocations("file:" + localDir + "/")
                // 파일 이름이 매번 새로 지어져 내용이 바뀌지 않으므로, 휴대폰이 저장해 두고 바로 쓰게 한다
                .setCacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic());
    }
}
