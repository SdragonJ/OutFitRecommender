// 캐릭터 종류와 사용자의 선택 저장. (FEATURE_SPEC D15)
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import type { Target } from './types';

const CHARACTER_KEY = 'outfit.character';

export type CharacterId = 'A' | 'B' | 'C' | 'D';

export type Style = 'REAL' | 'FLAT';
export type Gender = 'MALE' | 'FEMALE';

export const STYLES: { id: Style; name: string }[] = [
  { id: 'REAL', name: '실사풍' },
  { id: 'FLAT', name: '2D풍' },
];

export const CHARACTERS: { id: CharacterId; name: string; style: Style; gender: Gender }[] = [
  { id: 'B', name: '♂ 남자', style: 'REAL', gender: 'MALE' },
  { id: 'A', name: '♀ 여자', style: 'REAL', gender: 'FEMALE' },
  { id: 'D', name: '♂ 남자', style: 'FLAT', gender: 'MALE' },
  { id: 'C', name: '♀ 여자', style: 'FLAT', gender: 'FEMALE' },
];

/** 기본 캐릭터 그림 주소. 앱을 새로 켤 때마다 값이 바뀌어, 휴대폰에 남은 예전 그림을 쓰지 않는다. */
const IMAGE_STAMP = Date.now();
export const characterImage = (serverUrl: string, id: CharacterId) => `${serverUrl}/api/characters/${id}?v=${IMAGE_STAMP}`;

export function useCharacter(): { character: CharacterId; setCharacterId: (id: CharacterId) => void } {
  const [id, setId] = useState<CharacterId>('A');

  useEffect(() => {
    AsyncStorage.getItem(CHARACTER_KEY).then((v) => {
      if (v === 'A' || v === 'B' || v === 'C' || v === 'D') setId(v); // 예전 마네킹 선택값(slim 등)은 무시
    });
  }, []);

  const setCharacterId = useCallback((next: CharacterId) => {
    setId(next);
    AsyncStorage.setItem(CHARACTER_KEY, next).catch(() => {});
  }, []);

  return { character: id, setCharacterId };
}

/** 실사 착용 이미지를 자동으로 만들고, 입혀보기에 '실사로 보기'를 두는 캐릭터 */
export const autoPhoto = (id: CharacterId) => id === 'B' || id === 'D';

/** 고른 캐릭터의 성별 */
export const genderOf = (id: CharacterId): Gender => CHARACTERS.find((c) => c.id === id)!.gender;

/** 이 옷을 그 캐릭터에게 입힐 수 있는지: 같은 성별 옷이나 공용 옷만 */
export const fits = (target: Target | null | undefined, id: CharacterId) => !target || target === 'UNISEX' || target === genderOf(id);

/** 화면 밖(API 요청)에서 쓰는, 저장된 선택의 성별 */
export async function loadCharacterId(): Promise<CharacterId> {
  const v = await AsyncStorage.getItem(CHARACTER_KEY);
  return v === 'B' || v === 'C' || v === 'D' ? v : 'A';
}

export async function loadGender(): Promise<Gender> {
  return genderOf(await loadCharacterId());
}
