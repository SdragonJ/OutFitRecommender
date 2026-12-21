// 백엔드 DTO와 맞춘 타입 (API.md / back/src/main/java/com/outfit/dto)
export type Category = 'TOP' | 'BOTTOM' | 'OUTER' | 'SHOES';
export type Season = 'SPRING' | 'SUMMER' | 'FALL' | 'WINTER' | 'ALL';

export const CATEGORY_LABEL: Record<Category, string> = {
  TOP: '상의',
  BOTTOM: '하의',
  OUTER: '아우터',
  SHOES: '신발',
};

export const SEASON_LABEL: Record<Season, string> = {
  SPRING: '봄',
  SUMMER: '여름',
  FALL: '가을',
  WINTER: '겨울',
  ALL: '사계절',
};

// FEATURE_SPEC §5 색 조합 표의 색 이름 (표시용 한글)
export const COLOR_LABEL: Record<string, string> = {
  WHITE: '화이트',
  BLACK: '블랙',
  GREY: '그레이',
  BEIGE: '베이지',
  CREAM: '크림',
  YELLOW_BEIGE: '옐로베이지',
  BROWN: '브라운',
  KHAKI: '카키',
  NAVY: '네이비',
  LIGHT_DENIM: '연청',
  MID_DENIM: '중청',
};

export interface Clothes {
  id: number;
  imageUrl: string;
  category?: Category;
  color?: string;
  season?: Season;
  aiCategory?: Category;
  aiConfidence?: number;
  confirmed: boolean;
}

export interface LoginResponse {
  token: string;
  user: { id: number; nickname: string };
}

export interface RecommendationResponse {
  recommendationId: number;
  weather: { temp: number; desc: string } | null;
  sets: {
    setNo: number;
    items: { slot: Category; clothes: { id: number; imageUrl: string | null } }[];
  }[];
}
