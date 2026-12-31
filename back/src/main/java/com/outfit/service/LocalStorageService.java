package com.outfit.service;

import com.outfit.config.OutfitProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.UUID;

import org.springframework.http.HttpStatus;

/**
 * 로컬 디스크 저장 구현 ({@code outfit.storage.type=local}).
 * {@code outfit.storage.local-dir} 아래에 저장하고 {@code public-base-url} 로 URL 을 만든다.
 * 정적 서빙은 {@link com.outfit.config.StaticFilesConfig} 가 담당.
 */
@Service
public class LocalStorageService implements StorageService {

    private static final Logger log = LoggerFactory.getLogger(LocalStorageService.class);

    private final Path root;
    private final String publicBaseUrl;

    public LocalStorageService(OutfitProperties props) {
        this.root = Paths.get(props.getStorage().getLocalDir()).toAbsolutePath().normalize();
        this.publicBaseUrl = trimTrailingSlash(props.getStorage().getPublicBaseUrl());
        try {
            Files.createDirectories(root);
        } catch (IOException e) {
            throw new IllegalStateException("업로드 디렉터리 생성 실패: " + root, e);
        }
        log.info("LocalStorageService root={} publicBaseUrl={}", root, publicBaseUrl);
    }

    @Override
    public String store(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "이미지 파일이 비어 있습니다");
        }
        String ext = StringUtils.getFilenameExtension(file.getOriginalFilename());
        String name = UUID.randomUUID().toString().replace("-", "")
                + (ext != null && !ext.isBlank() ? "." + ext.toLowerCase() : "");
        Path target = root.resolve(name).normalize();
        if (!target.startsWith(root)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "잘못된 파일명");
        }
        try {
            file.transferTo(target);
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "파일 저장 실패", e);
        }
        return publicBaseUrl + "/" + name;
    }

    @Override
    public String store(byte[] data, String extension) {
        return store(data, "", extension);
    }

    @Override
    public String store(byte[] data, String prefix, String extension) {
        String name = prefix + UUID.randomUUID().toString().replace("-", "") + "." + extension.toLowerCase();
        Path target = root.resolve(name).normalize();
        if (!target.startsWith(root)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "잘못된 파일명");
        }
        try {
            Files.write(target, data);
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "파일 저장 실패", e);
        }
        return publicBaseUrl + "/" + name;
    }

    @Override
    public byte[] load(String url) {
        if (url == null || !url.startsWith(publicBaseUrl + "/")) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "옷 사진을 찾을 수 없어요.");
        }
        Path target = root.resolve(url.substring((publicBaseUrl + "/").length())).normalize();
        if (!target.startsWith(root)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "옷 사진을 찾을 수 없어요.");
        }
        try {
            return Files.readAllBytes(target);
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "옷 사진을 찾을 수 없어요.", e);
        }
    }

    @Override
    public void delete(String url) {
        if (url == null || !url.startsWith(publicBaseUrl + "/")) {
            log.warn("delete 대상 URL 이 이 저장소 소유가 아님: {}", url);
            return;
        }
        String name = url.substring((publicBaseUrl + "/").length());
        Path target = root.resolve(name).normalize();
        if (!target.startsWith(root)) {
            return;
        }
        try {
            Files.deleteIfExists(target);
        } catch (IOException e) {
            log.warn("파일 삭제 실패 {}: {}", target, e.toString());
        }
    }

    private static String trimTrailingSlash(String s) {
        return (s != null && s.endsWith("/")) ? s.substring(0, s.length() - 1) : s;
    }
}
