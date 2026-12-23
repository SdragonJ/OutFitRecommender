package com.outfit.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * application.yml 의 {@code outfit.*} 바인딩.
 * storage / vision / weather / auth 의 provider 는 모두 <b>미정</b> — 기본값 stub.
 * 벤더가 정해지면 provider 값을 바꾸고 해당 구현체(@Component) 를 추가한다.
 */
@ConfigurationProperties(prefix = "outfit")
public class OutfitProperties {

    private Storage storage = new Storage();
    private Vision vision = new Vision();
    private Cutout cutout = new Cutout();
    private Image image = new Image();
    private Weather weather = new Weather();
    private Auth auth = new Auth();

    public Storage getStorage() {
        return storage;
    }

    public void setStorage(Storage storage) {
        this.storage = storage;
    }

    public Vision getVision() {
        return vision;
    }

    public void setVision(Vision vision) {
        this.vision = vision;
    }

    public Image getImage() {
        return image;
    }

    public void setImage(Image image) {
        this.image = image;
    }

    /** 캐릭터 착용 이미지 생성 (D19, Gemini). 키가 없으면 기능이 꺼진다. */
    public static class Image {
        private String apiKey;
        private String model = "gemini-nano-banana-3";

        public String getApiKey() {
            return apiKey;
        }

        public void setApiKey(String apiKey) {
            this.apiKey = apiKey;
        }

        public String getModel() {
            return model;
        }

        public void setModel(String model) {
            this.model = model;
        }
    }

    public Cutout getCutout() {
        return cutout;
    }

    public void setCutout(Cutout cutout) {
        this.cutout = cutout;
    }

    public Weather getWeather() {
        return weather;
    }

    public void setWeather(Weather weather) {
        this.weather = weather;
    }

    public Auth getAuth() {
        return auth;
    }

    public void setAuth(Auth auth) {
        this.auth = auth;
    }

    public static class Storage {
        /** local | s3 */
        private String type = "local";
        private String localDir = "./uploads";
        private String publicBaseUrl = "http://localhost:8082/files";
        private S3 s3 = new S3();

        public String getType() {
            return type;
        }

        public void setType(String type) {
            this.type = type;
        }

        public String getLocalDir() {
            return localDir;
        }

        public void setLocalDir(String localDir) {
            this.localDir = localDir;
        }

        public String getPublicBaseUrl() {
            return publicBaseUrl;
        }

        public void setPublicBaseUrl(String publicBaseUrl) {
            this.publicBaseUrl = publicBaseUrl;
        }

        public S3 getS3() {
            return s3;
        }

        public void setS3(S3 s3) {
            this.s3 = s3;
        }

        public static class S3 {
            private String bucket;
            private String region = "ap-northeast-2";

            public String getBucket() {
                return bucket;
            }

            public void setBucket(String bucket) {
                this.bucket = bucket;
            }

            public String getRegion() {
                return region;
            }

            public void setRegion(String region) {
                this.region = region;
            }
        }
    }

    public static class Vision {
        /** stub | claude (D3 확정: Claude API 이미지 인식) */
        private String provider = "stub";
        private String apiKey;
        /** 옷 사진 분석에 쓸 모델 (가벼운 Haiku 계열). */
        private String model = "claude-haiku-5-5";
        /** 사용자 1명이 하루에 분석(=API 호출)할 수 있는 사진 수. 넘으면 429. */
        private int dailyLimitPerUser = 20;
        /** 서버 전체가 하루에 분석할 수 있는 사진 수 (비용 안전장치). 넘으면 429. */
        private int dailyLimitTotal = 200;
        /** AI 에 보내기 전 사진을 이 길이(px, 긴 변) 이하로 줄인다. 비용 절감 + 좌표 일치. */
        private int maxImageEdge = 1024;

        /** 캐릭터에 입힐 옷 그림을 그리는 모델 (D15). */
        private String garmentModel = "claude-sonnet-5-6";

        public String getGarmentModel() {
            return garmentModel;
        }

        public void setGarmentModel(String garmentModel) {
            this.garmentModel = garmentModel;
        }

        public String getProvider() {
            return provider;
        }

        public void setProvider(String provider) {
            this.provider = provider;
        }

        public String getApiKey() {
            return apiKey;
        }

        public void setApiKey(String apiKey) {
            this.apiKey = apiKey;
        }

        public String getModel() {
            return model;
        }

        public void setModel(String model) {
            this.model = model;
        }

        public int getDailyLimitPerUser() {
            return dailyLimitPerUser;
        }

        public void setDailyLimitPerUser(int dailyLimitPerUser) {
            this.dailyLimitPerUser = dailyLimitPerUser;
        }

        public int getDailyLimitTotal() {
            return dailyLimitTotal;
        }

        public void setDailyLimitTotal(int dailyLimitTotal) {
            this.dailyLimitTotal = dailyLimitTotal;
        }

        public int getMaxImageEdge() {
            return maxImageEdge;
        }

        public void setMaxImageEdge(int maxImageEdge) {
            this.maxImageEdge = maxImageEdge;
        }
    }

    public static class Cutout {
        /** false 면 배경 제거를 건너뛴다. */
        private boolean enabled = true;
        /** 옷만 찍은 사진용 U2Net-P ONNX 모델 경로. 파일이 없으면 해당 사진은 배경 제거 없이 동작. */
        private String modelPath = "./models/u2netp.onnx";
        /** 사람이 입은 사진용 옷 분할(U2Net cloth seg) ONNX 모델 경로. 없으면 입은 사진은 배경 제거 없이 동작. */
        private String clothModelPath = "./models/u2net_cloth_seg.onnx";

        public boolean isEnabled() {
            return enabled;
        }

        public void setEnabled(boolean enabled) {
            this.enabled = enabled;
        }

        public String getModelPath() {
            return modelPath;
        }

        public String getClothModelPath() {
            return clothModelPath;
        }

        public void setClothModelPath(String clothModelPath) {
            this.clothModelPath = clothModelPath;
        }

        public void setModelPath(String modelPath) {
            this.modelPath = modelPath;
        }
    }

    public static class Weather {
        /** stub | openweather | kma (미정) */
        private String provider = "stub";
        private String apiKey;

        public String getProvider() {
            return provider;
        }

        public void setProvider(String provider) {
            this.provider = provider;
        }

        public String getApiKey() {
            return apiKey;
        }

        public void setApiKey(String apiKey) {
            this.apiKey = apiKey;
        }
    }

    public static class Auth {
        /** stub | kakao | google (1종만, 미정) */
        private String provider = "stub";
        private String jwtSecret;
        private int tokenTtlMinutes = 120;

        public String getProvider() {
            return provider;
        }

        public void setProvider(String provider) {
            this.provider = provider;
        }

        public String getJwtSecret() {
            return jwtSecret;
        }

        public void setJwtSecret(String jwtSecret) {
            this.jwtSecret = jwtSecret;
        }

        public int getTokenTtlMinutes() {
            return tokenTtlMinutes;
        }

        public void setTokenTtlMinutes(int tokenTtlMinutes) {
            this.tokenTtlMinutes = tokenTtlMinutes;
        }
    }
}
