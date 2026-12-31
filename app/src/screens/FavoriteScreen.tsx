import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api, resolveImageUrl } from '../api/client';
import { useAuth } from '../auth';
import { characterImage, useCharacter } from '../character';
import CharacterPicker from '../components/CharacterPicker';
import HeartButton from '../components/HeartButton';
import LookOverlay, { lookOf } from '../components/LookOverlay';
import { Button } from '../components/ui';
import { LookImage } from '../components/LookImage';
import { useTheme } from '../theme';
import type { Clothes } from '../types';

/** 선호 코디 추천: 좋아요한 조합 중에서 하나씩 추천한다. */
export default function FavoriteScreen() {
  const { colors } = useTheme();
  const { serverUrl, token } = useAuth();
  const { character, setCharacterId } = useCharacter();
  const [list, setList] = useState<{ character: string; items: number[][]; error?: string }>();
  const [closet, setCloset] = useState<Clothes[]>([]);
  const [index, setIndex] = useState(0);
  const [photos, setPhotos] = useState<Record<string, { url?: string; error?: string }>>({});
  const requested = useRef(new Set<string>());

  useFocusEffect(
    useCallback(() => {
      let stopped = false;
      Promise.all([api.likes(serverUrl, token!, character), api.listClothes(serverUrl, token!), api.savedOutfits(serverUrl, token!, character)])
        .then(([items, clothes, saved]) => {
          if (stopped) return;
          // 저장해 둔 착용 이미지를 미리 받아 둔다. 계절·지시문이 바뀌어도 좋아요한 모습 그대로 불러온다(최신 것 우선).
          const found: Record<string, { url: string }> = {};
          for (const o of saved) {
            const key = `${character}:${[...o.clothesIds].sort((a, b) => a - b).join(',')}`;
            found[key] ??= { url: o.imageUrl };
          }
          for (const ids of items) {
            const url = resolveImageUrl(serverUrl, found[`${character}:${ids.join(',')}`]?.url);
            if (url) Image.prefetch(url).catch(() => {});
          }
          setPhotos((p) => ({ ...p, ...found }));
          setCloset(clothes);
          setIndex(Math.floor(Math.random() * Math.max(1, items.length)));
          setList({ character, items });
        })
        .catch((e: Error) => !stopped && setList({ character, items: [], error: e.message }));
      return () => {
        stopped = true;
      };
    }, [serverUrl, token, character]),
  );

  const ready = list?.character === character;
  const ids = ready && list.items.length > 0 ? list.items[index % list.items.length] : undefined;
  const key = ids ? `${character}:${ids.join(',')}` : undefined;
  const photo = key ? photos[key] : undefined;

  // 저장해 둔 이미지가 없는 조합만 새로 만든다
  useEffect(() => {
    if (!key || !ids || photos[key] || requested.current.has(key)) return;
    requested.current.add(key);
    api
      .customImage(serverUrl, token!, ids, character, false)
      .then(({ imageUrl }) => setPhotos((p) => ({ ...p, [key]: { url: imageUrl } })))
      .catch((e: Error) => {
        requested.current.delete(key); // 다시 들어오면 재시도
        setPhotos((p) => ({ ...p, [key]: { error: e.message } }));
      });
  }, [key]);

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, gap: 12 }}>
      <CharacterPicker character={character} onChange={setCharacterId} />
      {!ready ? (
        <ActivityIndicator color={colors.text} />
      ) : !ids ? (
        <Text style={{ color: colors.subText, textAlign: 'center' }}>
          {list.error ?? '아직 좋아요한 코디가 없어요. 착용 이미지 오른쪽 위의 하트를 눌러 주세요.'}
        </Text>
      ) : (
        <>
          <View>
            <LookImage
              uri={photo?.url ? resolveImageUrl(serverUrl, photo.url) : characterImage(serverUrl, character)}
              style={styles.photo}
              resizeMode="contain"
            />
            <LookOverlay items={lookOf(ids, closet)} />
            <HeartButton clothesIds={ids} character={character} />
          </View>
          {!photo && <ActivityIndicator color={colors.text} />}
          {photo?.error && <Text style={{ color: colors.subText, fontSize: 12 }}>{photo.error}</Text>}
          <Text style={{ color: colors.subText, textAlign: 'center' }}>
            {ids.map((id) => closet.find((c) => c.id === id)?.subType ?? '옷').join(' · ')}
          </Text>
          <Button title="다른 선호 코디" disabled={list.items.length < 2} onPress={() => setIndex((i) => i + 1)} />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  photo: { width: '100%', aspectRatio: 3 / 4, borderRadius: 24 },
});
