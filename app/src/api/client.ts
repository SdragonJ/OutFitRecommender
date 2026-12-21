// 백엔드 호출 래퍼 (fetch). 엔드포인트는 API.md 기준.
import { Category, Clothes, LoginResponse, RecommendationResponse, Season } from '../types';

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
  } catch {
    throw new ApiError(0, '서버에 연결할 수 없어요. 서버 주소와 Wi-Fi를 확인해 주세요.');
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

  uploadClothes: (serverUrl: string, token: string, image: { uri: string; name: string; type: string }) => {
    const form = new FormData();
    // React Native 의 FormData 는 {uri,name,type} 객체를 파일로 취급한다.
    form.append('image', image as unknown as Blob);
    return request<Clothes>(serverUrl, '/api/clothes', { method: 'POST', token, form });
  },

  patchClothes: (
    serverUrl: string,
    token: string,
    id: number,
    patch: { category?: Category; color?: string; season?: Season },
  ) => request<Clothes>(serverUrl, `/api/clothes/${id}`, { method: 'PATCH', token, json: patch }),

  deleteClothes: (serverUrl: string, token: string, id: number) =>
    request<void>(serverUrl, `/api/clothes/${id}`, { method: 'DELETE', token }),

  getRecommendation: (serverUrl: string, token: string, id: number) =>
    request<RecommendationResponse>(serverUrl, `/api/recommendations/${id}`, { token }),

  recommend: (serverUrl: string, token: string, place: string, mood: string) =>
    request<RecommendationResponse>(serverUrl, '/api/recommendations', {
      method: 'POST',
      token,
      json: { place, mood },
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
