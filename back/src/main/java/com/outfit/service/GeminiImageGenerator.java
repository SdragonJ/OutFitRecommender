package com.outfit.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.outfit.config.OutfitProperties;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Map;

/** Gemini Interactions API 로 이미지를 만든다. */
@Service
public class GeminiImageGenerator implements ImageGenerator {

    private static final URI URL = URI.create("https://generativelanguage.googleapis.com/v1beta/interactions");

    private final OutfitProperties props;
    private final ObjectMapper json;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();

    public GeminiImageGenerator(OutfitProperties props, ObjectMapper json) {
        this.props = props;
        this.json = json;
    }

    @Override
    public byte[] generate(String prompt, List<byte[]> jpegs) {
        String key = props.getImage().getApiKey();
        if (key == null || key.isBlank() || key.startsWith("PASTE_")) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "착용 이미지 기능이 꺼져 있어요.");
        }
        List<Object> input = new ArrayList<>();
        input.add(Map.of("type", "text", "text", prompt));
        for (byte[] jpeg : jpegs) {
            input.add(Map.of("type", "image", "mime_type", "image/jpeg",
                    "data", Base64.getEncoder().encodeToString(jpeg)));
        }
        try {
            String body = json.writeValueAsString(Map.of(
                    "model", props.getImage().getModel(),
                    "input", input,
                    "response_format", Map.of("type", "image", "aspect_ratio", "3:4", "image_size", "1K")));
            HttpRequest request = HttpRequest.newBuilder(URL)
                    .timeout(Duration.ofSeconds(120))
                    .header("x-goog-api-key", key)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();
            HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
            JsonNode root = json.readTree(response.body());
            if (response.statusCode() != 200) {
                throw new IllegalStateException("Gemini " + response.statusCode() + ": "
                        + root.path("error").path("message").asText());
            }
            for (JsonNode step : root.path("steps")) {
                if ("model_output".equals(step.path("type").asText())) {
                    for (JsonNode content : step.path("content")) {
                        if ("image".equals(content.path("type").asText())) {
                            return Base64.getDecoder().decode(content.path("data").asText());
                        }
                    }
                }
            }
            throw new IllegalStateException("Gemini 응답에 이미지가 없음");
        } catch (IOException e) {
            throw new IllegalStateException("Gemini 호출 실패", e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Gemini 호출 중단", e);
        }
    }
}
