// 캐릭터 종류와 사용자의 선택 저장. (FEATURE_SPEC D15)
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

const CHARACTER_KEY = 'outfit.character';

export type CharacterId = 'A' | 'B';

export const CHARACTERS: { id: CharacterId; name: string }[] = [
  { id: 'A', name: '여자' },
  { id: 'B', name: '남자' },
];

/** 기본 캐릭터 그림 주소. 그림을 바꾸면 v 를 올려 휴대폰에 남은 예전 그림을 안 쓰게 한다. */
export const characterImage = (serverUrl: string, id: CharacterId) => `${serverUrl}/api/characters/${id}?v=8`;

export function useCharacter(): { character: CharacterId; setCharacterId: (id: CharacterId) => void } {
  const [id, setId] = useState<CharacterId>('A');

  useEffect(() => {
    AsyncStorage.getItem(CHARACTER_KEY).then((v) => {
      if (v === 'A' || v === 'B') setId(v); // 예전 마네킹 선택값(slim 등)은 무시
    });
  }, []);

  const setCharacterId = useCallback((next: CharacterId) => {
    setId(next);
    AsyncStorage.setItem(CHARACTER_KEY, next).catch(() => {});
  }, []);

  return { character: id, setCharacterId };
}
