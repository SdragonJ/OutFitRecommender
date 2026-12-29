import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api, resolveImageUrl } from '../api/client';
import { useAuth } from '../auth';
import type { Garments } from '../avatarSvg';
import { autoPhoto, characterImage, fits, useCharacter } from '../character';
import CharacterPicker from '../components/CharacterPicker';
import Avatar from '../components/Avatar';
import OutfitPicker from '../components/OutfitPicker';
import { Button, Chip } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { useTheme } from '../theme';
import { CATEGORY_LABEL, Category, Clothes } from '../types';

const SLOT_ORDER: Category[] = ['OUTER', 'TOP', 'BOTTOM', 'SHOES'];

type Props = NativeStackScreenProps<RootStackParamList, 'TryOn'>;

/** 입혀보기(D20): 내 옷을 눌러 캐릭터에 바로 입혀 본다. 2D 옷 그림이라 기다림과 추가 비용이 없다. */
export default function TryOnScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const { serverUrl, token } = useAuth();
  const { character, setCharacterId } = useCharacter();
  const [items, setItems] = useState<Clothes[]>([]);
  const [loading, setLoading] = useState(true);
  const [worn, setWorn] = useState<Partial<Record<Category, number>>>({}); // 슬롯 → 옷 id
  const [drawing, setDrawing] = useState<number[]>([]); // 지금 그림을 만드는 중인 옷 id
  const [stage, setStage] = useState({ width: 0, height: 0 });

  useFocusEffect(
    useCallback(() => {
      let stopped = false;
      api
        .listClothes(serverUrl, token!)
        .then((list) => !stopped && setItems(list.filter((c) => c.confirmed && c.category)))
        .catch((e: Error) => !stopped && Alert.alert('옷장을 불러오지 못했어요', e.message))
        .finally(() => !stopped && setLoading(false));
      return () => {
        stopped = true;
      };
    }, [serverUrl, token]),
  );

  /** 고른 옷을 입힌다. 그림이 없는 옷은 이때 한 번만 그린다. */
  const pick = async (c: Clothes) => {
    const slot = c.category!;
    setWorn((w) => ({ ...w, [slot]: c.id }));
    if (c.garmentSvg || drawing.includes(c.id)) return;
    setDrawing((ids) => [...ids, c.id]);
    try {
      const { garmentSvg } = await api.drawGarment(serverUrl, token!, c.id);
      setItems((list) => list.map((x) => (x.id === c.id ? { ...x, garmentSvg } : x)));
    } catch (e) {
      setWorn((w) => (w[slot] === c.id ? { ...w, [slot]: undefined } : w));
      Alert.alert('옷 그림을 만들지 못했어요', (e as Error).message);
    } finally {
      setDrawing((ids) => ids.filter((id) => id !== c.id));
    }
  };

  const garments: Garments = {};
  for (const [slot, id] of Object.entries(worn)) {
    const svg = items.find((c) => c.id === id && fits(c.target, character))?.garmentSvg;
    if (svg) garments[slot as Category] = svg;
  }

  // 실사 착용 이미지. "캐릭터:옷id들" → 결과. 빈 객체는 저장해 둔 것이 없다는 뜻
  const [photos, setPhotos] = useState<Record<string, { url?: string; error?: string; loading?: boolean }>>({});
  const ids = SLOT_ORDER.flatMap((slot) =>
    items.some((c) => c.id === worn[slot] && fits(c.target, character)) ? [worn[slot]!] : [],
  );
  const photoKey = autoPhoto(character) && ids.length > 0 ? `${character}:${ids.join(',')}` : undefined;
  const photo = photoKey ? photos[photoKey] : undefined;

  /** cachedOnly 면 저장해 둔 이미지만 찾고, 아니면 새로 만든다(비용 발생). */
  const loadPhoto = (key: string, cachedOnly: boolean) => {
    if (!cachedOnly) setPhotos((p) => ({ ...p, [key]: { loading: true } }));
    api
      .customImage(serverUrl, token!, ids, character, cachedOnly)
      .then(({ imageUrl }) => setPhotos((p) => ({ ...p, [key]: imageUrl ? { url: imageUrl } : {} })))
      .catch((e: Error) => setPhotos((p) => ({ ...p, [key]: { error: e.message } })));
  };

  // 만들어 둔 조합이면 버튼 없이 바로 보여 준다
  useEffect(() => {
    if (photoKey && !photos[photoKey]) loadPhoto(photoKey, true);
  }, [photoKey]);

  const wearable = items.filter((c) => fits(c.target, character));
  const wornClothes: Partial<Record<Category, Clothes>> = {};
  for (const c of wearable) if (worn[c.category!] === c.id) wornClothes[c.category!] = c;
  // 신발은 내 옷장에 있을 때만 칸을 만든다
  const slots = SLOT_ORDER.filter((slot) => slot !== 'SHOES' || wearable.some((c) => c.category === slot));
  // 캐릭터(600x1000)가 무대 안에 다 들어오는 폭
  const width = Math.min(stage.width, (stage.height * 600) / 1000);

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={styles.container}>
      <View style={styles.chips}>
        <CharacterPicker character={character} onChange={setCharacterId} />
        <View style={{ flex: 1 }} />
        <Chip label="처음 모습" onPress={() => setWorn({})} />
      </View>

      <View style={[styles.stage, { backgroundColor: colors.soft }]} onLayout={(e) => setStage(e.nativeEvent.layout)}>
        {photo?.url ? (
          <Image source={{ uri: resolveImageUrl(serverUrl, photo.url) }} style={styles.base} resizeMode="contain" />
        ) : Object.keys(garments).length === 0 ? (
          // 입은 옷이 없으면 첫 화면과 같은 기본 캐릭터 그림
          <Image source={{ uri: characterImage(serverUrl, character) }} style={styles.base} resizeMode="contain" />
        ) : (
          width > 0 && <Avatar character={character} width={width} garments={garments} />
        )}
        {drawing.length > 0 && (
          <View style={styles.busy}>
            <ActivityIndicator color="#4a3238" size="small" />
            <Text style={{ color: '#4a3238', fontSize: 12 }}>옷을 그리는 중이에요 (처음 한 번만)</Text>
          </View>
        )}
      </View>

      {photo?.error && <Text style={{ color: colors.subText, fontSize: 12 }}>{photo.error}</Text>}
      {photoKey && !photo?.url && (
        <Button
          title={photo?.loading ? '실제처럼 입혀 보는 중이에요 (약 20초)' : '실사로 보기'}
          disabled={photo?.loading}
          onPress={() => loadPhoto(photoKey, false)}
        />
      )}

      {loading ? (
        <ActivityIndicator color={colors.text} />
      ) : items.length === 0 ? (
        <Button title="옷 등록" secondary onPress={() => navigation.navigate('ClothesAdd')} />
      ) : (
        <OutfitPicker
          key={character}
          slots={slots}
          worn={wornClothes}
          closet={wearable}
          svgOf={(c) => c.garmentSvg}
          onPick={pick}
          onRemove={(slot) => setWorn((w) => ({ ...w, [slot]: undefined }))}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  stage: { width: '100%', aspectRatio: 3 / 4, alignItems: 'center', justifyContent: 'center', borderRadius: 24, overflow: 'hidden' },
  base: { width: '100%', height: '100%' },
  busy: { position: 'absolute', bottom: 8, flexDirection: 'row', alignItems: 'center', gap: 6 },
});
