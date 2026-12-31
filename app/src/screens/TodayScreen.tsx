import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api, resolveImageUrl } from '../api/client';
import { useAuth } from '../auth';
import { CharacterId, useCharacter } from '../character';
import CharacterPicker from '../components/CharacterPicker';
import HeartButton from '../components/HeartButton';
import LookOverlay, { lookOf, lookUris } from '../components/LookOverlay';
import { Button } from '../components/ui';
import { LookImage } from '../components/LookImage';
import type { RootStackParamList } from '../navigation/types';
import { useTheme } from '../theme';
import type { Clothes } from '../types';

type Look = { imageUrl: string; clothesIds: number[]; liked: boolean };

const COUNT = 4; // 아래 2개씩 두 줄. 고른 하나를 위에 크게 보여 준다
const comboKey = (ids: number[]) => [...ids].sort((a, b) => a - b).join(',');
const shuffle = <T,>(list: T[]) => list.map((v) => [Math.random(), v] as const).sort((a, b) => a[0] - b[0]).map(([, v]) => v);

/**
 * 오늘의 코디 추천: 만들어 둔 코디를 보여 준다. 하트 누른 것이 먼저(랜덤), 남는 자리는 나머지(랜덤).
 * 만들어 둔 코디가 없으면 코디 만들기로 안내한다.
 */
export default function TodayScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'Today'>) {
  const { colors } = useTheme();
  const { serverUrl, token } = useAuth();
  const { character, setCharacterId } = useCharacter();
  const [state, setState] = useState<{ character: CharacterId; looks: Look[]; error?: string }>();
  const [closet, setCloset] = useState<Clothes[]>([]);
  const [selected, setSelected] = useState(0); // 위에 크게 보여 주는 코디 (기본은 첫 번째)

  useEffect(() => {
    let stopped = false;
    setState(undefined);
    setSelected(0);
    const load = async (): Promise<Look[]> => {
      const [saved, likes, clothes] = await Promise.all([
        api.savedOutfits(serverUrl, token!, character),
        api.likes(serverUrl, token!, character),
        api.listClothes(serverUrl, token!),
      ]);
      if (stopped) return [];
      setCloset(clothes);
      const liked = new Set(likes.map(comboKey));
      // 같은 조합은 가장 최근 그림 하나만 (목록은 최신 것부터 온다)
      const byCombo = new Map<string, Look>();
      for (const o of saved) {
        const key = comboKey(o.clothesIds);
        if (!byCombo.has(key)) byCombo.set(key, { imageUrl: o.imageUrl, clothesIds: o.clothesIds, liked: liked.has(key) });
      }
      const all = [...byCombo.values()];
      return [...shuffle(all.filter((l) => l.liked)), ...shuffle(all.filter((l) => !l.liked))].slice(0, COUNT);
    };
    load()
      .then((looks) => !stopped && setState({ character, looks }))
      .catch((e: Error) => !stopped && setState({ character, looks: [], error: e.message }));
    return () => {
      stopped = true;
    };
  }, [serverUrl, token, character]);

  const ready = state?.character === character;
  const looks = ready ? state.looks : [];
  const main = looks[selected] ?? looks[0];

  /** 착용 이미지 위에 옷 목록과 하트를 올린 큰 그림 */
  const big = (look: Look) => (
    <View style={[styles.big, { backgroundColor: colors.soft }]}>
      <LookImage uri={resolveImageUrl(serverUrl, look.imageUrl)} style={styles.fill} resizeMode="contain"
        preload={lookUris(serverUrl, lookOf(look.clothesIds, closet))}
      >
        <LookOverlay items={lookOf(look.clothesIds, closet)} />
        <HeartButton clothesIds={look.clothesIds} character={character} />
      </LookImage>
    </View>
  );

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, gap: 12 }}>
      <CharacterPicker character={character} onChange={setCharacterId} />
      {!ready ? (
        <View style={{ gap: 8 }}>
          <ActivityIndicator color={colors.text} />
          <Text style={{ color: colors.subText, textAlign: 'center' }}>코디를 고르는 중이에요</Text>
        </View>
      ) : state.error ? (
        <Text style={{ color: colors.subText, textAlign: 'center' }}>{state.error}</Text>
      ) : !main ? (
        <View style={{ gap: 12 }}>
          <Text style={{ color: colors.text, textAlign: 'center', fontSize: 16 }}>현재 코디가 없습니다. 코디를 만들까요?</Text>
          {/* replace: 만들고 뒤로 가면 첫 화면이고, 다시 들어오면 새로 불러온다 */}
          <Button title="코디 만들기" onPress={() => navigation.replace('TryOn')} />
        </View>
      ) : (
        <>
          {big(main)}
          <View style={styles.grid}>
            {looks.map((look) => {
              const on = look === main;
              return (
                <Pressable
                  key={look.imageUrl}
                  style={[styles.card, { borderColor: on ? colors.primary : 'transparent' }]}
                  onPress={() => setSelected(looks.indexOf(look))}
                  accessibilityState={{ selected: on }}
                >
                  <LookImage uri={resolveImageUrl(serverUrl, look.imageUrl)} style={styles.photo} />
                  {look.liked && <Text style={styles.mark}>♥</Text>}
                  {on && <Text style={[styles.badge, { backgroundColor: colors.primary, color: colors.onPrimary }]}>위에 보는 중</Text>}
                </Pressable>
              );
            })}
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  big: { width: '100%', aspectRatio: 3 / 4, borderRadius: 24, overflow: 'hidden' },
  fill: { width: '100%', height: '100%' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  card: { width: '48.5%', borderWidth: 3, borderRadius: 19 },
  photo: { width: '100%', aspectRatio: 3 / 4, borderRadius: 16 },
  mark: { position: 'absolute', top: 6, right: 10, color: '#ff4d6d', fontSize: 22 },
  badge: { position: 'absolute', left: 6, bottom: 6, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, overflow: 'hidden', fontSize: 11, fontWeight: '700' },
});
