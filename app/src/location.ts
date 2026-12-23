// 날씨 조회용 현재 위치. 권한이 없거나 못 가져오면 undefined → 서버가 서울 기준으로 조회한다.
import * as Location from 'expo-location';

export async function currentCoords(): Promise<{ lat: number; lon: number } | undefined> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return undefined;
    // 날씨는 대략적인 위치면 충분하다. 최근 위치가 있으면 바로 쓰고, 새로 잡을 때는 5초만 기다린다.
    const position =
      (await Location.getLastKnownPositionAsync({ maxAge: 30 * 60 * 1000 })) ??
      (await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 5000)),
      ]));
    return position ? { lat: position.coords.latitude, lon: position.coords.longitude } : undefined;
  } catch {
    return undefined; // 위치 서비스가 꺼져 있는 경우 등
  }
}
