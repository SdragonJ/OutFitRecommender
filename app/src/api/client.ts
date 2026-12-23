// 백엔드 호출 래퍼 (fetch). 엔드포인트는 API.md 기준.
import { loadPrefs } from '../prefs';
import { Category, Clothes, LoginResponse, Pattern, RecommendationResponse, Season } from '../types';

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function request<T>(
  serverUrl: string,
  path: string,
  opts: { method?: string; token?: string | null; json?: unknown; form?: FormData } = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  let body: BodyInit | undefined;
  if (opts.json !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(opts.json);
  } else if (opts.form) {
    body = opts.form; // Content-Type(boundary)은 fetch가 자동 지정
  }

  let res: Response;
  try {
    res = await fetch(serverUrl.replace(/\/+$/, '') + path, { method: opts.method ?? 'GET', headers, body });
  } catch (e) {
    // 원인 파악용으로 실제 오류와 요청 주소를 같이 보여 준다.
    const detail = e instanceof Error ? e.message : String(e);
    throw new ApiError(
      0,
      `서버에 연결할 수 없어요. 서버 주소와 Wi-Fi를 확인해 주세요.\n\n[${opts.method ?? 'GET'} ${path}]\n${detail}`,
    );
  }
  if (!res.ok) {
    let msg = `요청에 실패했어요 (${res.status})`;
    try {
      const data = await res.json();
      if (data?.message) msg = data.message;
    } catch {
      /* 본문 없음 */
    }
    throw new ApiError(res.status, msg);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  login: (serverUrl: string, accessToken: string) =>
    request<LoginResponse>(serverUrl, '/api/auth/login', {
      method: 'POST',
      json: { provider: 'kakao', accessToken },
    }),

  listClothes: (serverUrl: string, token: string, category?: Category) =>
    request<Clothes[]>(serverUrl, '/api/clothes' + (category ? `?category=${category}` : ''), { token }),

  // Expo SDK 의 전역 fetch 는 {uri,name,type} 파일 첨부를 지원하지 않는다
  // ("Unsupported FormDataPart implementation"). React Native 의 XMLHttpRequest 는 지원하므로 업로드만 XHR 로 보낸다.
  uploadClothes: (serverUrl: string, token: string, image: { uri: string; name: string; type: string }) =>
    new Promise<Clothes[]>((resolve, reject) => {
      const form = new FormData();
      form.append('image', image as unknown as Blob);

      const xhr = new XMLHttpRequest();
      xhr.open('POST', serverUrl.replace(/\/+$/, '') + '/api/clothes');
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      xhr.timeout = 60000; // Content-Type(boundary)은 XHR 이 자동 지정
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            resolve(JSON.parse(xhr.responseText) as Clothes[]);
          } catch {
            reject(new ApiError(xhr.status, '서버 응답을 읽지 못했어요.'));
          }
          return;
        }
        let msg = `요청에 실패했어요 (${xhr.status})`;
        try {
          const data = JSON.parse(xhr.responseText);
          if (data?.message) msg = data.message;
        } catch {
          /* 본문 없음 */
        }
        reject(new ApiError(xhr.status, msg));
      };
      xhr.onerror = () =>
        reject(new ApiError(0, '서버에 연결할 수 없어요. 서버 주소와 Wi-Fi를 확인해 주세요. [POST /api/clothes]'));
      xhr.ontimeout = () => reject(new ApiError(0, '업로드 시간이 너무 오래 걸려요. 다시 시도해 주세요.'));
      xhr.send(form);
    }),

  patchClothes: (
    serverUrl: string,
    token: string,
    id: number,
    patch: {
      category?: Category;
      color?: string;
      season?: Season;
      subType?: string;
      pattern?: Pattern;
      warmth?: number;
      formality?: number;
    },
  ) => request<Clothes>(serverUrl, `/api/clothes/${id}`, { method: 'PATCH', token, json: patch }),

  deleteClothes: (serverUrl: string, token: string, id: number) =>
    request<void>(serverUrl, `/api/clothes/${id}`, { method: 'DELETE', token }),

  // 캐릭터에 입힐 옷 그림. 처음이면 서버가 AI 로 그려서 10초 안팎 걸린다.
  drawGarment: (serverUrl: string, token: string, clothesId: number) =>
    request<{ garmentSvg: string }>(serverUrl, `/api/clothes/${clothesId}/garment`, { method: 'POST', token }),

  /** 코디를 캐릭터에 입힌 이미지. 처음이면 20초 안팎 걸린다. */
  outfitImage: (serverUrl: string, token: string, id: number, setNo: number, character: string) =>
    request<{ imageUrl: string }>(serverUrl, `/api/recommendations/${id}/image?setNo=${setNo}&character=${character}`, {
      method: 'POST',
      token,
    }),

  homeImage: (serverUrl: string, token: string, character: string) =>
    request<{ imageUrl: string }>(serverUrl, `/api/recommendations/home-image?character=${character}`, { token }),

  getRecommendation: (serverUrl: string, token: string, id: number) =>
    request<RecommendationResponse>(serverUrl, `/api/recommendations/${id}`, { token }),

  recommend: async (serverUrl: string, token: string, place: string, mood: string, coords?: { lat: number; lon: number }, seen?: number[]) =>
    request<RecommendationResponse>(serverUrl, '/api/recommendations', {
      method: 'POST',
      token,
      json: { place, mood, ...coords, seen, prefs: await loadPrefs() },
    }),
};

/**
 * 백엔드가 돌려주는 imageUrl 은 http://localhost:8082/files/... 형태일 수 있다.
 * 실기기에서는 localhost 가 안 되므로, 주소의 앞부분(origin)을 앱이 쓰는 서버 주소로 바꾼다.
 */
export function resolveImageUrl(serverUrl: string, url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  const m = url.match(/^https?:\/\/[^/]+(\/.*)$/);
  return m ? serverUrl.replace(/\/+$/, '') + m[1] : url;
}
