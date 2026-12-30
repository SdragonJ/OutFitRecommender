import type { Clothes } from '../types';
export type RootStackParamList = {
  Login: undefined;
  Closet: undefined;
  ClothesAdd: undefined;
  RecommendChat: undefined;
  // place·mood·coords·seen 은 "다른 조합 보기" 에 쓴다
  Home: undefined;
  TryOn: undefined;
  Today: undefined;
  Settings: undefined;
  Preference: undefined;
  ClothesEdit: { clothes: Clothes };
  SavedOutfits: { today?: boolean } | undefined;
  Favorite: undefined;
  RecommendResult: {
    recommendationId: number;
    place: string;
    mood: string;
    coords?: { lat: number; lon: number };
    seen: number[];
  };
};
