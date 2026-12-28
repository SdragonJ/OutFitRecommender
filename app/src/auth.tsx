// 로그인 상태(토큰)와 서버 주소. AsyncStorage 에 저장해서 앱을 껐다 켜도 유지된다.
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import React, { createContext, useContext, useEffect, useState } from 'react';

interface AuthValue {
  /** 저장된 값을 다 불러왔는지 (false 인 동안은 화면을 그리지 않는다) */
  ready: boolean;
  serverUrl: string;
  setServerUrl: (u: string) => void;
  token: string | null;
  nickname: string | null;
  signIn: (token: string, nickname: string) => void;
  signOut: () => void;
}

const AuthContext = createContext<AuthValue | null>(null);

// 실기기(Expo Go)에서는 localhost 가 안 되므로 PC의 IP 가 필요하다.
// 개발 중에는 앱이 Metro(PC:8081)에서 로드되므로 hostUri("IP:8081") 에서 PC 의 IP 를 자동으로 얻는다.
// (터널 모드/배포 빌드처럼 hostUri 가 없거나 PC 주소가 아니면 아래 FALLBACK 을 쓰고, 로그인 화면에서 직접 입력한다.)
const FALLBACK_SERVER_URL = 'http://192.168.0.10:8082';
const BACKEND_PORT = 8082;

function detectServerUrl(): string | null {
  // 웹: 페이지를 연 주소(PC)의 백엔드 포트
  if (Platform.OS === 'web') return `http://${window.location.hostname}:${BACKEND_PORT}`;
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  if (!host || host.endsWith('.exp.direct')) return null;
  return `http://${host}:${BACKEND_PORT}`;
}

const DETECTED_SERVER_URL = detectServerUrl();
const DEFAULT_SERVER_URL = DETECTED_SERVER_URL ?? FALLBACK_SERVER_URL;

const KEY_SERVER = 'outfit.serverUrl';
const KEY_TOKEN = 'outfit.token';
const KEY_NICK = 'outfit.nickname';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [serverUrl, setServerUrlState] = useState(DEFAULT_SERVER_URL);
  const [token, setToken] = useState<string | null>(null);
  const [nickname, setNickname] = useState<string | null>(null);

  useEffect(() => {
    AsyncStorage.multiGet([KEY_SERVER, KEY_TOKEN, KEY_NICK])
      .then((rows) => {
        const m = Object.fromEntries(rows);
        // 자동 감지된 주소가 있으면 우선 (Wi-Fi 를 옮겨 IP 가 바뀌어도 저장된 옛 값에 안 묶이게).
        if (!DETECTED_SERVER_URL && m[KEY_SERVER]) setServerUrlState(m[KEY_SERVER]!);
        if (m[KEY_TOKEN]) {
          setToken(m[KEY_TOKEN]!);
          setNickname(m[KEY_NICK] ?? null);
        }
      })
      .finally(() => setReady(true));
  }, []);

  const value: AuthValue = {
    ready,
    serverUrl,
    setServerUrl: (u) => {
      setServerUrlState(u);
      AsyncStorage.setItem(KEY_SERVER, u);
    },
    token,
    nickname,
    signIn: (t, n) => {
      setToken(t);
      setNickname(n);
      AsyncStorage.multiSet([[KEY_TOKEN, t], [KEY_NICK, n]]);
    },
    signOut: () => {
      setToken(null);
      setNickname(null);
      AsyncStorage.multiRemove([KEY_TOKEN, KEY_NICK]);
    },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const v = useContext(AuthContext);
  if (!v) throw new Error('AuthProvider 안에서 사용해야 합니다');
  return v;
}
