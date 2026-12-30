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

export const COLOR_HEX: Record<string, string> = {
  WHITE: '#FFFFFF',
  BLACK: '#222222',
  GREY: '#9A9A9F',
  BEIGE: '#D9C3A0',
  CREAM: '#FBF1D5',
  YELLOW_BEIGE: '#E3C27A',
  BROWN: '#7A5138',
  KHAKI: '#7D7B52',
  NAVY: '#25345C',
  LIGHT_DENIM: '#A9CDEE',
  MID_DENIM: '#5B7FAE',
};

export type Pattern = 'SOLID' | 'STRIPE' | 'CHECK' | 'PRINT';

export const PATTERN_LABEL: Record<Pattern, string> = {
  SOLID: '무지',
  STRIPE: '스트라이프',
  CHECK: '체크',
  PRINT: '프린트',
};

// 1~5 단계 (백엔드 warmth / formality)
export const WARMTH_LABEL: Record<number, string> = { 1: '아주 얇음', 2: '얇음', 3: '보통', 4: '두꺼움', 5: '패딩급' };
export const FORMALITY_LABEL: Record<number, string> = { 1: '운동복', 2: '편한 옷', 3: '캐주얼', 4: '단정', 5: '정장' };

export type Target = 'MALE' | 'FEMALE' | 'UNISEX';

export const TARGET_LABEL: Record<Target, string> = { FEMALE: '여성', MALE: '남성', UNISEX: '공용' };

/** 원피스는 상의 칸에 넣지만 하의와 같이 입지 않는다. */
export const isDress = (c: { subType?: string | null } | null | undefined) => !!c?.subType?.includes('원피스');

export interface Clothes {
  target?: Target;
  id: number;
  imageUrl: string;
  /** 사진 속 옷 위치 [x1,y1,x2,y2] (0~1). 있으면 imageUrl 은 자르지 않은 원본 */
  box?: number[];
  /** 배경을 지운 투명 PNG. 없으면(null/undefined) imageUrl 을 쓴다. */
  cutoutUrl?: string;
  garmentSvg?: string;
  category?: Category;
  color?: string;
  subType?: string;
  pattern?: Pattern;
  warmth?: number;
  formality?: number;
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
    items: {
      slot: Category;
      clothes: { id: number; imageUrl: string | null; cutoutUrl?: string | null; garmentSvg?: string | null; subType?: string | null; warmth?: number | null; target?: Target | null };
    }[];
  }[];
}

/** 코디 보관함의 한 장. season 은 예전에 만든 것이면 null. */
export interface SavedOutfit {
  imageUrl: string;
  /** 만든 날짜 (YYYY.MM.DD) */
  createdAt?: string;
  season: 'spring' | 'summer' | 'fall' | 'winter' | null;
  clothesIds: number[];
}
