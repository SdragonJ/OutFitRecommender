// 추천 선호 설정. 개인용이라 휴대폰에 저장하고 추천 요청에 함께 보낸다. (FEATURE_SPEC D16)
import AsyncStorage from '@react-native-async-storage/async-storage';

const PREFS_KEY = 'outfit.prefs';

export interface Prefs {
  pattern: 'ANY' | 'ONE' | 'SOLID';
  jeans: 'MORE' | 'NORMAL' | 'LESS';
  colors: string[];
}

export const DEFAULT_PREFS: Prefs = { pattern: 'ONE', jeans: 'NORMAL', colors: [] };

export async function loadPrefs(): Promise<Prefs> {
  try {
    const v = await AsyncStorage.getItem(PREFS_KEY);
    return v ? { ...DEFAULT_PREFS, ...(JSON.parse(v) as Partial<Prefs>) } : DEFAULT_PREFS;
  } catch {
    return DEFAULT_PREFS;
  }
}

export const savePrefs = (p: Prefs) => AsyncStorage.setItem(PREFS_KEY, JSON.stringify(p));
