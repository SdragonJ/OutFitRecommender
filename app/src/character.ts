// 캐릭터 종류와 사용자의 선택 저장. (FEATURE_SPEC D15)
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import type { Target } from './types';

const CHARACTER_KEY = 'outfit.character';

export type CharacterId = 'A' | 'B' | 'C' | 'D';

export type Style = 'REAL' | 'FLAT';
export type Gender = 'MALE' | 'FEMALE';

export const STYLES: { id: Style; name: string }[] = [
  { id: 'REAL', name: '실사' },
  { id: 'FLAT', name: '2D' },
];

export const CHARACTERS: { id: CharacterId; name: string; style: Style; gender: Gender }[] = [
  { id: 'B', name: '♂ 남자', style: 'REAL', gender: 'MALE' },
  { id: 'A', name: '♀ 여자', style: 'REAL', gender: 'FEMALE' },
  { id: 'D', name: '♂ 남자', style: 'FLAT', gender: 'MALE' },
  { id: 'C', name: '♀ 여자', style: 'FLAT', gender: 'FEMALE' },
];

/** 머리 그림 이름 "색_길이_모양". '' 는 원래 기본 그림(A: 갈색 긴 웨이브). */
export type Hair = string;

export type HairChoice = { color: 'black' | 'brown'; style: 'wave' | 'straight'; length: 'long' | 'bob' };

/** 캐릭터 설정의 항목. 항목마다 하나씩 고른다. */
export const HAIR_OPTIONS: { key: keyof HairChoice; name: string; items: { id: string; name: string }[] }[] = [
  { key: 'color', name: '색', items: [{ id: 'brown', name: '갈색' }, { id: 'black', name: '검은색' }] },
  { key: 'style', name: '머리 스타일', items: [{ id: 'wave', name: '웨이브' }, { id: 'straight', name: '직모' }] },
  { key: 'length', name: '머리 길이', items: [{ id: 'long', name: '긴머리' }, { id: 'bob', name: '단발' }] },
];

/** 머리를 바꿀 수 있는 캐릭터(여자) */
export const hasHair = (id: CharacterId) => id === 'A' || id === 'C';

const DEFAULT_CHOICE: HairChoice = { color: 'brown', style: 'wave', length: 'long' };

export const hairId = (id: CharacterId, c: HairChoice): Hair => {
  const name = `${c.color}_${c.length}_${c.style}`;
  return id === 'A' && name === 'brown_long_wave' ? '' : name; // A 의 기본 그림이 갈색 긴 웨이브다
};

const HAIR_KEY = 'outfit.hair';
let hairs: Partial<Record<CharacterId, HairChoice>> = {};

/** 지금 고른 색·스타일·길이 */
export const hairChoiceOf = (id: CharacterId): HairChoice => hairs[id] ?? DEFAULT_CHOICE;

/** 지금 고른 머리. 고를 수 없는 캐릭터는 '' */
export const hairOf = (id: CharacterId): Hair => (hasHair(id) ? hairId(id, hairChoiceOf(id)) : '');

/** 기본 캐릭터 그림 주소. 앱을 새로 켤 때마다 값이 바뀌어, 휴대폰에 남은 예전 그림을 쓰지 않는다. */
const IMAGE_STAMP = Date.now();
export const characterImage = (serverUrl: string, id: CharacterId, hair: Hair = hairOf(id)) =>
  `${serverUrl}/api/characters/${id}?v=${IMAGE_STAMP}&hair=${hair}`;

/** 착용 이미지 위에 겹치는 머리 (투명 PNG). season 은 그 착용 이미지를 만든 계절. */
export const hairImage = (serverUrl: string, id: CharacterId, hair: Hair, season: string) =>
  `${serverUrl}/api/characters/${id}/hair?hair=${hair}&season=${season}&v=${IMAGE_STAMP}`;

// 고른 캐릭터는 모든 화면이 함께 쓴다. 화면마다 따로 들고 있으면, 뒤에 남아 있던 화면에 다른 성별이 보인다.
let currentId: CharacterId = 'A';
let loading = false;
let chosen = false;
let hairChosen = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());
// 캐릭터나 머리가 바뀌면 값이 달라져 화면을 다시 그린다
const snapshot = () => `${currentId}:${hairOf(currentId)}`;

const apply = (next: CharacterId) => {
  currentId = next;
  notify();
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  if (!loading) {
    loading = true;
    AsyncStorage.getItem(CHARACTER_KEY).then((v) => {
      // 읽는 사이에 사용자가 골랐으면 그 선택을 둔다. 예전 마네킹 선택값(slim 등)은 무시
      if (!chosen && (v === 'A' || v === 'B' || v === 'C' || v === 'D')) apply(v);
    });
    AsyncStorage.getItem(HAIR_KEY).then((v) => {
      if (!v || hairChosen) return;
      // 예전 방식으로 저장한 값(글자)은 버리고 기본값을 쓴다
      hairs = Object.fromEntries(Object.entries(JSON.parse(v)).filter(([, c]) => typeof c === 'object' && c));
      notify();
    });
  }
  return () => {
    listeners.delete(listener);
  };
};

const setCharacterId = (next: CharacterId) => {
  chosen = true;
  apply(next);
  AsyncStorage.setItem(CHARACTER_KEY, next).catch(() => {});
};

export const setHair = (id: CharacterId, choice: HairChoice) => {
  hairChosen = true;
  hairs = { ...hairs, [id]: choice };
  notify();
  AsyncStorage.setItem(HAIR_KEY, JSON.stringify(hairs)).catch(() => {});
};

export function useCharacter(): { character: CharacterId; setCharacterId: (id: CharacterId) => void } {
  const character = useSyncExternalStore(subscribe, snapshot, snapshot).split(':')[0] as CharacterId;
  return { character, setCharacterId };
}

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
