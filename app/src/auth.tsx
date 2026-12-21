// 로그인 상태(토큰)와 서버 주소. AsyncStorage 에 저장해서 앱을 껐다 켜도 유지된다.
import AsyncStorage from '@react-native-async-storage/async-storage';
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

// 실기기(Expo Go)에서는 localhost 가 안 되므로 로그인 화면에서 PC의 IP로 바꿔 입력한다.
const DEFAULT_SERVER_URL = 'http://192.168.0.10:8082';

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
        if (m[KEY_SERVER]) setServerUrlState(m[KEY_SERVER]!);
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
