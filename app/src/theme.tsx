// 앱 색 테마: 화이트 / 블랙 (FEATURE_SPEC D7). 기본값은 기기 설정을 따라감.
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';

const THEME_KEY = 'outfit.themeMode';

export type ThemeMode = 'system' | 'light' | 'dark';

export interface Colors {
  bg: string;
  card: string;
  text: string;
  subText: string;
  border: string;
  primary: string; // 강조(버튼) 배경
  onPrimary: string; // 강조 위 글자
  danger: string;
}

const LIGHT: Colors = {
  bg: '#FFFFFF',
  card: '#F4F4F4',
  text: '#111111',
  subText: '#6B6B6B',
  border: '#DDDDDD',
  primary: '#111111',
  onPrimary: '#FFFFFF',
  danger: '#C62828',
};

const DARK: Colors = {
  bg: '#000000',
  card: '#1A1A1A',
  text: '#FFFFFF',
  subText: '#9A9A9A',
  border: '#333333',
  primary: '#FFFFFF',
  onPrimary: '#000000',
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
