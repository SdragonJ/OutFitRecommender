import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api, resolveImageUrl } from '../api/client';
import { useAuth } from '../auth';
import { CHARACTERS, useCharacter } from '../character';
import Avatar from '../components/Avatar';
import { Garments, showsFigure } from '../avatarSvg';
import GarmentThumb from '../components/GarmentThumb';
import { Button, Chip } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { useTheme } from '../theme';
import { CATEGORY_LABEL, RecommendationResponse } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'RecommendResult'>;

export default function RecommendResultScreen({ navigation, route }: Props) {
  const { colors } = useTheme();
  const { serverUrl, token } = useAuth();
  const [data, setData] = useState<RecommendationResponse | null>(null);
  const { character, setCharacterId } = useCharacter();
  const [drawn, setDrawn] = useState<Record<number, string>>({}); // 옷 id → 이번에 새로 그린 SVG
  const [failed, setFailed] = useState<Record<number, string>>({}); // 옷 id → 실패 이유

  useEffect(() => {
    api
      .getRecommendation(serverUrl, token!, route.params.recommendationId)
      .then(setData)
      .catch((e: Error) => Alert.alert('결과를 불러오지 못했어요', e.message));
  }, [serverUrl, token, route.params.recommendationId]);

  // 아직 그림이 없는 옷을 한 벌씩 그린다 (한 번 그리면 서버에 저장돼 다음부터는 바로 나온다)
  useEffect(() => {
    if (!data) return;
    let stopped = false;
    const missing = new Set<number>();
    data.sets.forEach((s) => s.items.forEach((it) => !it.clothes.garmentSvg && missing.add(it.clothes.id)));
    (async () => {
      for (const id of missing) {
        if (stopped) return;
        try {
          const { garmentSvg } = await api.drawGarment(serverUrl, token!, id);
          if (!stopped) setDrawn((prev) => ({ ...prev, [id]: garmentSvg }));
        } catch (e) {
          if (!stopped) setFailed((prev) => ({ ...prev, [id]: (e as Error).message }));
        }
      }
    })();
    return () => {
      stopped = true;
    };
  }, [data, serverUrl, token]);

  const [loadingMore, setLoadingMore] = useState(false);
  const [index, setIndex] = useState(0); // 보고 있는 코디
  const [photos, setPhotos] = useState<Record<string, { url?: string; error?: string }>>({}); // "setNo-캐릭터" → 착용 이미지
  const requested = useRef(new Set<string>());
  const setNo = data ? (data.sets[index] ?? data.sets[0]).setNo : undefined;
  const photoKey = `${setNo}-${character}`;

  // 보고 있는 코디의 착용 이미지만 만든다 (서버가 저장해 두므로 같은 코디는 비용이 다시 들지 않는다).
  useEffect(() => {
    if (setNo === undefined || requested.current.has(photoKey)) return;
    requested.current.add(photoKey);
    api
      .outfitImage(serverUrl, token!, route.params.recommendationId, setNo, character)
      .then(({ imageUrl }) => setPhotos((p) => ({ ...p, [photoKey]: { url: imageUrl } })))
      .catch((e: Error) => setPhotos((p) => ({ ...p, [photoKey]: { error: e.message } })));
  }, [photoKey, setNo, character, serverUrl, token, route.params.recommendationId]);

  const showOthers = async () => {
    const { place, mood, coords, seen } = route.params;
    setLoadingMore(true);
    try {
      const r = await api.recommend(serverUrl, token!, place, mood, coords, seen);
      navigation.replace('RecommendResult', {
        recommendationId: r.recommendationId,
        place,
        mood,
        coords,
        seen: [...seen, r.recommendationId],
      });
    } catch (e) {
      Alert.alert('다른 조합', (e as Error).message);
    } finally {
      setLoadingMore(false);
    }
  };

  if (!data) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <ActivityIndicator color={colors.text} />
      </View>
    );
  }

  const set = data.sets[index] ?? data.sets[0];
  const garments: Garments = {};
  let drawing = 0;
  let error: string | undefined;
  for (const it of set.items) {
    const svg = it.clothes.garmentSvg ?? drawn[it.clothes.id];
    if (svg) garments[it.slot] = svg;
    else if (failed[it.clothes.id]) error = failed[it.clothes.id];
    else drawing += 1;
  }

  const topItem = set.items.find((it) => it.slot === 'TOP');
  const fitted = showsFigure(topItem?.clothes.subType, topItem?.clothes.warmth);

  const photo = photos[photoKey];

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, gap: 12 }}>
      {data.weather && (
        <View style={[styles.weather, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 18 }}>{data.weather.temp}℃</Text>
          <Text style={{ color: colors.subText, fontSize: 12, flex: 1 }}>{data.weather.desc}</Text>
        </View>
      )}

      <View style={styles.tabs}>
        {data.sets.map((s, i) => (
          <Chip key={s.setNo} label={`코디 ${s.setNo}`} selected={s === set} onPress={() => setIndex(i)} />
        ))}
        <View style={{ flex: 1 }} />
        {CHARACTERS.map((c) => (
          <Chip key={c.id} label={c.name} selected={c.id === character} onPress={() => setCharacterId(c.id)} />
        ))}
      </View>

      <View style={[styles.stage, { backgroundColor: colors.soft }]}>
        {photo?.url ? (
          <Image source={{ uri: resolveImageUrl(serverUrl, photo.url) }} style={styles.photo} resizeMode="contain" />
        ) : (
          <>
            <Avatar character={character} width={260} garments={garments} fitted={fitted} />
            {photo?.error ? (
              <Text style={{ color: '#4a3238', fontSize: 12, paddingHorizontal: 12 }}>{photo.error}</Text>
            ) : (
              <View style={styles.drawing}>
                <ActivityIndicator color="#4a3238" size="small" />
                <Text style={{ color: '#4a3238', fontSize: 12 }}>실제처럼 입혀 보는 중이에요 (약 20초)</Text>
              </View>
            )}
          </>
        )}
        {drawing > 0 && (
          <View style={styles.drawing}>
            <ActivityIndicator color="#4a3238" size="small" />
            <Text style={{ color: '#4a3238', fontSize: 12 }}>옷 {drawing}벌을 그리는 중이에요</Text>
          </View>
        )}
        {error && <Text style={{ color: '#4a3238', fontSize: 12 }}>{error} 다시 들어오면 재시도해요.</Text>}
      </View>

      <View style={styles.row}>
        {set.items.map((it) => (
          <View key={it.slot} style={[styles.item, { backgroundColor: colors.surface }]}>
            <GarmentThumb
              svg={garments[it.slot]}
              category={it.slot}
              photo={resolveImageUrl(serverUrl, it.clothes.cutoutUrl ?? it.clothes.imageUrl)}
            />
            <Text style={{ color: colors.subText, fontSize: 12 }}>{CATEGORY_LABEL[it.slot]}</Text>
          </View>
        ))}
      </View>

      <Button title="다른 조합 보기" onPress={showOthers} disabled={loadingMore} />
      <Button title="다시 고르기" secondary onPress={() => navigation.goBack()} />
      <Button title="처음으로" secondary onPress={() => navigation.popTo('Home')} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  weather: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1.5, borderRadius: 16, padding: 12 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  stage: { alignItems: 'center', paddingVertical: 8, borderRadius: 24 },
  photo: { width: '100%', aspectRatio: 3 / 4, borderRadius: 20 },
  drawing: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  row: { flexDirection: 'row', gap: 8 },
  item: { flex: 1, maxWidth: 110, gap: 4, alignItems: 'center', padding: 6, borderRadius: 16 },
});
