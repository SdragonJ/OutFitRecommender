// 앱 색 테마: 파스텔 핑크의 밝은/어두운 버전 (FEATURE_SPEC D7, D12). 기본값은 기기 설정을 따라감.
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';

const THEME_KEY = 'outfit.themeMode';

export type ThemeMode = 'system' | 'light' | 'dark';

export interface Colors {
  bg: string;
  card: string;
  surface: string; // 흰 카드·버튼 바탕
  soft: string; // 옷·캐릭터 뒤 연분홍
  text: string;
  subText: string;
  border: string;
  primary: string; // 강조(버튼) 배경
  onPrimary: string; // 강조 위 글자
  danger: string;
}

const LIGHT: Colors = {
  bg: '#FFFAFB',
  card: '#FFEAF0',
  surface: '#FFFFFF',
  soft: '#FFEAF0',
  text: '#4A3238',
  subText: '#9A8288',
  border: '#F1DFE3',
  primary: '#FF7F96',
  onPrimary: '#FFFFFF',
  danger: '#C62828',
};

const DARK: Colors = {
  bg: '#1B1417',
  card: '#2B2024',
  surface: '#2B2024',
  soft: '#F6DDE4', // 검은 옷이 묻히지 않게 어두운 테마에서도 밝게
  text: '#FFF4F6',
  subText: '#B59CA3',
  border: '#45343A',
  primary: '#FF8FA3',
  onPrimary: '#2B1218',
  danger: '#EF5350',
};

interface ThemeValue {
  mode: ThemeMode;
  setMode: (m: ThemeMode) => void;
  colors: Colors;
  isDark: boolean;
}

const ThemeContext = createContext<ThemeValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('system');

  // 저장된 선택 불러오기
  useEffect(() => {
    AsyncStorage.getItem(THEME_KEY).then((v) => {
      if (v === 'system' || v === 'light' || v === 'dark') setModeState(v);
    });
  }, []);

  const setMode = (m: ThemeMode) => {
    setModeState(m);
    AsyncStorage.setItem(THEME_KEY, m);
  };

  const value = useMemo<ThemeValue>(() => {
    const isDark = mode === 'system' ? system === 'dark' : mode === 'dark';
    return { mode, setMode, isDark, colors: isDark ? DARK : LIGHT };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, system]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeValue {
  const v = useContext(ThemeContext);
  if (!v) throw new Error('ThemeProvider 안에서 사용해야 합니다');
  return v;
}
