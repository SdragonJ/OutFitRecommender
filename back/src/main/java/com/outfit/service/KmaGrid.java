package com.outfit.service;

/** 위경도 → 기상청 동네예보 격자(nx, ny). 기상청이 안내하는 람베르트 정각원추 투영 상수를 쓴다. */
record KmaGrid(int nx, int ny) {

    static KmaGrid of(double lat, double lon) {
        double toRad = Math.PI / 180.0;
        double re = 6371.00877 / 5.0; // 지구 반경 / 격자 간격(km)
        double slat1 = 30.0 * toRad;
        double slat2 = 60.0 * toRad;
        double olon = 126.0 * toRad;
        double olat = 38.0 * toRad;

        double sn = Math.log(Math.cos(slat1) / Math.cos(slat2))
                / Math.log(Math.tan(Math.PI * 0.25 + slat2 * 0.5) / Math.tan(Math.PI * 0.25 + slat1 * 0.5));
        double sf = Math.pow(Math.tan(Math.PI * 0.25 + slat1 * 0.5), sn) * Math.cos(slat1) / sn;
        double ro = re * sf / Math.pow(Math.tan(Math.PI * 0.25 + olat * 0.5), sn);
        double ra = re * sf / Math.pow(Math.tan(Math.PI * 0.25 + lat * toRad * 0.5), sn);
        double theta = lon * toRad - olon;
        if (theta > Math.PI) {
            theta -= 2.0 * Math.PI;
        }
        if (theta < -Math.PI) {
            theta += 2.0 * Math.PI;
        }
        theta *= sn;
        return new KmaGrid(
                (int) Math.floor(ra * Math.sin(theta) + 43 + 0.5),
                (int) Math.floor(ro - ra * Math.cos(theta) + 136 + 0.5));
    }
}
