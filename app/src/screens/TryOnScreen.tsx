import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api, resolveImageUrl } from '../api/client';
import { useAuth } from '../auth';
import type { Garments } from '../avatarSvg';
import { characterImage, fits, useCharacter } from '../character';
import CharacterPicker from '../components/CharacterPicker';
import Avatar from '../components/Avatar';
import GarmentThumb from '../components/GarmentThumb';
import { Button, Chip } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { useTheme } from '../theme';
import { CATEGORY_LABEL, Category, Clothes } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'TryOn'>;

/** 입혀보기(D20): 내 옷을 눌러 캐릭터에 바로 입혀 본다. 2D 옷 그림이라 기다림과 추가 비용이 없다. */
export default function TryOnScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const { serverUrl, token } = useAuth();
  const { character, setCharacterId } = useCharacter();
  const [items, setItems] = useState<Clothes[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<Category>('TOP');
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

  /** 누르면 입고, 입은 옷을 다시 누르면 벗는다. 그림이 없는 옷은 이때 한 번만 그린다. */
  const toggle = async (c: Clothes) => {
    const slot = c.category!;
    const off = worn[slot] === c.id;
    setWorn((w) => ({ ...w, [slot]: off ? undefined : c.id }));
    if (off || c.garmentSvg || drawing.includes(c.id)) return;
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

  const shown = items.filter((c) => c.category === category && fits(c.target, character));
  // 캐릭터(600x1000)가 무대 안에 다 들어오는 폭
  const width = Math.min(stage.width, (stage.height * 600) / 1000);

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <View style={styles.chips}>
        <CharacterPicker character={character} onChange={setCharacterId} />
        <View style={{ flex: 1 }} />
        <Chip label="처음 모습" onPress={() => setWorn({})} />
      </View>

      <View style={[styles.stage, { backgroundColor: colors.soft }]} onLayout={(e) => setStage(e.nativeEvent.layout)}>
        {Object.keys(garments).length === 0 ? (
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

      <View style={styles.chips}>
        {(Object.keys(CATEGORY_LABEL) as Category[]).map((c) => (
          <Chip key={c} label={CATEGORY_LABEL[c]} selected={category === c} onPress={() => setCategory(c)} />
        ))}
      </View>

      {loading ? (
        <ActivityIndicator color={colors.text} style={styles.list} />
      ) : shown.length === 0 ? (
        <View style={styles.list}>
          <Text style={{ color: colors.subText, textAlign: 'center' }}>
            이 캐릭터가 입을 수 있는 {CATEGORY_LABEL[category]} 옷이 없어요.
          </Text>
          <Button title="옷 등록" secondary onPress={() => navigation.navigate('ClothesAdd')} />
        </View>
      ) : (
        <ScrollView horizontal style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8 }}>
          {shown.map((c) => (
            <Pressable
              key={c.id}
              onPress={() => toggle(c)}
              style={[
                styles.cell,
                { backgroundColor: colors.surface, borderColor: worn[category] === c.id ? colors.primary : 'transparent' },
              ]}
            >
              <GarmentThumb svg={c.garmentSvg} category={c.category} photo={resolveImageUrl(serverUrl, c.cutoutUrl ?? c.imageUrl)} />
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 24, overflow: 'hidden' },
  base: { width: '100%', height: '100%' },
  busy: { position: 'absolute', bottom: 8, flexDirection: 'row', alignItems: 'center', gap: 6 },
  list: { minHeight: 110, justifyContent: 'center', gap: 8 },
  cell: { width: 104, padding: 4, borderRadius: 18, borderWidth: 3 },
});
