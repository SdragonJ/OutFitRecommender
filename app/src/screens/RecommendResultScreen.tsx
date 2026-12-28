import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api, resolveImageUrl } from '../api/client';
import { useAuth } from '../auth';
import { characterImage, fits, useCharacter } from '../character';
import CharacterPicker from '../components/CharacterPicker';
import type { Garments } from '../avatarSvg';
import GarmentThumb from '../components/GarmentThumb';
import { Button, Chip } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { useTheme } from '../theme';
import { CATEGORY_LABEL, Category, Clothes, RecommendationResponse } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'RecommendResult'>;

// 옷 카드를 보여 주는 순서
const SLOT_ORDER: Category[] = ['OUTER', 'TOP', 'BOTTOM', 'SHOES'];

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
  // "캐릭터:옷id들" → 착용 이미지. 빈 객체는 저장해 둔 것이 없다는 뜻
  const [photos, setPhotos] = useState<Record<string, { url?: string; error?: string; loading?: boolean }>>({});
  const requested = useRef(new Set<string>());

  // 추천 결과에서 직접 바꾼 옷. 코디 번호 → 슬롯 → 옷 id (null 이면 벗은 상태)
  const [changes, setChanges] = useState<Record<number, Partial<Record<Category, number | null>>>>({});
  const [picking, setPicking] = useState<Category | null>(null); // 옷 목록을 열어 둔 슬롯
  const [closet, setCloset] = useState<Clothes[]>([]);

  useEffect(() => {
    api
      .listClothes(serverUrl, token!)
      .then((list) => setCloset(list.filter((c) => c.confirmed && c.category)))
      .catch((e: Error) => Alert.alert('옷장을 불러오지 못했어요', e.message));
  }, [serverUrl, token]);

  // 지금 보고 있는 조합(추천 + 직접 벗기거나 바꾼 것)
  const current: Partial<Record<Category, number>> = {};
  const shownSet = data ? (data.sets[index] ?? data.sets[0]) : undefined;
  for (const it of shownSet?.items ?? []) current[it.slot] = it.clothes.id;
  let edited = false;
  for (const slot of SLOT_ORDER) {
    const id = shownSet ? changes[shownSet.setNo]?.[slot] : undefined;
    if (id === undefined || id === (current[slot] ?? null)) continue;
    edited = true;
    if (id === null) delete current[slot];
    else current[slot] = id;
  }
  const ids = SLOT_ORDER.flatMap((slot) => current[slot] ?? []).join(',');
  // 성별을 바꿔서 지금 코디에 못 입는 옷이 생기면 이미지를 만들지 않는다
  const mismatch = SLOT_ORDER.some((slot) => {
    const id = current[slot];
    const c = shownSet?.items.find((it) => it.clothes.id === id)?.clothes ?? closet.find((x) => x.id === id);
    return c !== undefined && !fits(c.target, character);
  });
  const photoKey = ids && !mismatch ? `${character}:${ids}` : undefined;

  /** cachedOnly 면 저장해 둔 이미지만 찾고, 아니면 새로 만든다(비용 발생). */
  const loadPhoto = (key: string, cachedOnly: boolean) => {
    if (!cachedOnly) setPhotos((p) => ({ ...p, [key]: { loading: true } }));
    api
      .customImage(serverUrl, token!, ids.split(',').map(Number), character, cachedOnly)
      .then(({ imageUrl }) => setPhotos((p) => ({ ...p, [key]: imageUrl ? { url: imageUrl } : {} })))
      .catch((e: Error) => setPhotos((p) => ({ ...p, [key]: { error: e.message } })));
  };

  // 저장해 둔 이미지가 있으면 버튼 없이 바로 보여준다
  useEffect(() => {
    if (!photoKey || requested.current.has(photoKey)) return;
    requested.current.add(photoKey);
    loadPhoto(photoKey, true);
  }, [photoKey]);

  const change = (no: number, slot: Category, id: number | null) =>
    setChanges((all) => ({ ...all, [no]: { ...all[no], [slot]: id } }));

  /** 목록에서 고른 옷을 입힌다. 그림이 없는 옷은 이때 한 번만 그린다. */
  const pick = async (no: number, c: Clothes) => {
    change(no, c.category!, c.id);
    setPicking(null);
    if (c.garmentSvg || drawn[c.id]) return;
    setFailed(({ [c.id]: _, ...rest }) => rest);
    try {
      const { garmentSvg } = await api.drawGarment(serverUrl, token!, c.id);
      setDrawn((prev) => ({ ...prev, [c.id]: garmentSvg }));
    } catch (e) {
      setFailed((prev) => ({ ...prev, [c.id]: (e as Error).message }));
    }
  };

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
  // 지금 입고 있는 옷 = 추천받은 옷에 직접 바꾼 것을 덮어쓴 결과
  const changed = changes[set.setNo] ?? {};
  const worn: Partial<Record<Category, RecommendationResponse['sets'][number]['items'][number]['clothes']>> = {};
  for (const it of set.items) worn[it.slot] = it.clothes;
  for (const slot of SLOT_ORDER) {
    const id = changed[slot];
    if (id === undefined) continue;
    worn[slot] = id === null ? undefined : closet.find((c) => c.id === id) ?? worn[slot];
  }

  const garments: Garments = {};
  let drawing = 0;
  let error: string | undefined;
  for (const slot of SLOT_ORDER) {
    const c = worn[slot];
    if (!c || !fits(c.target, character)) continue;
    const svg = c.garmentSvg ?? drawn[c.id];
    if (svg) garments[slot] = svg;
    else if (failed[c.id]) error = failed[c.id];
    else drawing += 1;
  }

  const photo = photoKey ? photos[photoKey] : undefined;
  // 신발은 추천에 있거나 내 옷장에 있을 때만 칸을 만든다
  const slots = SLOT_ORDER.filter((s) => s !== 'SHOES' || worn[s] || closet.some((c) => c.category === s));
  const choices = closet.filter((c) => c.category === picking && fits(c.target, character));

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
          <Chip key={s.setNo} label={`코디 ${s.setNo}`} selected={s === set} onPress={() => { setIndex(i); setPicking(null); }} />
        ))}
      </View>

      <CharacterPicker character={character} onChange={setCharacterId} />

      <View style={[styles.stage, { backgroundColor: colors.soft }]}>
        {mismatch ? (
          <>
            <Image source={{ uri: characterImage(serverUrl, character) }} style={styles.photo} resizeMode="contain" />
            <Text style={{ color: '#4a3238', fontSize: 12, paddingHorizontal: 12, textAlign: 'center' }}>
              이 코디에는 이 캐릭터가 입을 수 없는 옷이 있어요. ‘다른 조합 보기’를 눌러 주세요.
            </Text>
          </>
        ) : photo?.url ? (
          <Image source={{ uri: resolveImageUrl(serverUrl, photo.url) }} style={styles.photo} resizeMode="contain" />
        ) : (
          <>
            {/* 만들기 전·실패·옷을 모두 벗었을 때는 같은 캐릭터의 기본 그림(흰 티 + 흰 반바지) */}
            <Image source={{ uri: characterImage(serverUrl, character) }} style={styles.photo} resizeMode="contain" />
            {photo?.error && <Text style={{ color: '#4a3238', fontSize: 12, paddingHorizontal: 12 }}>{photo.error}</Text>}
            {photo?.loading ? (
              <View style={styles.drawing}>
                <ActivityIndicator color="#4a3238" size="small" />
                <Text style={{ color: '#4a3238', fontSize: 12 }}>실제처럼 입혀 보는 중이에요 (약 20초)</Text>
              </View>
            ) : (
              photoKey &&
              photo && (
                <View style={styles.make}>
                  <Button title="실사로 보기" onPress={() => loadPhoto(photoKey, false)} />
                </View>
              )
            )}
          </>
        )}
        {drawing > 0 && (
          <View style={styles.drawing}>
            <ActivityIndicator color="#4a3238" size="small" />
            <Text style={{ color: '#4a3238', fontSize: 12 }}>옷 {drawing}벌을 그리는 중이에요</Text>
          </View>
        )}
        {error && <Text style={{ color: '#4a3238', fontSize: 12 }}>{error} 다시 고르면 재시도해요.</Text>}
      </View>

      <View style={styles.row}>
        {slots.map((slot) => {
          const c = worn[slot];
          return (
            <Pressable
              key={slot}
              onPress={() => setPicking(picking === slot ? null : slot)}
              style={[styles.item, { backgroundColor: colors.surface, borderColor: picking === slot ? colors.primary : 'transparent' }]}
            >
              {c ? (
                <GarmentThumb
                  svg={garments[slot]}
                  category={slot}
                  photo={resolveImageUrl(serverUrl, c.cutoutUrl ?? c.imageUrl)}
                />
              ) : (
                <View style={styles.empty}>
                  <Text style={{ color: colors.subText, fontSize: 28 }}>+</Text>
                </View>
              )}
              <Text style={{ color: colors.subText, fontSize: 12 }}>{CATEGORY_LABEL[slot]}</Text>
              {c && (
                <Pressable
                  onPress={() => change(set.setNo, slot, null)}
                  hitSlop={8}
                  accessibilityLabel={`${CATEGORY_LABEL[slot]} 벗기`}
                  style={[styles.remove, { backgroundColor: colors.bg, borderColor: colors.border }]}
                >
                  <Text style={{ color: colors.text, fontSize: 13, fontWeight: '800' }}>✕</Text>
                </Pressable>
              )}
            </Pressable>
          );
        })}
      </View>

      {picking &&
        (choices.length === 0 ? (
          <Text style={{ color: colors.subText, textAlign: 'center' }}>등록한 {CATEGORY_LABEL[picking]} 옷이 없어요.</Text>
        ) : (
          <ScrollView horizontal contentContainerStyle={{ gap: 8 }}>
            {choices.map((c) => (
              <Pressable
                key={c.id}
                onPress={() => pick(set.setNo, c)}
                style={[styles.choice, { backgroundColor: colors.surface, borderColor: worn[picking]?.id === c.id ? colors.primary : 'transparent' }]}
              >
                <GarmentThumb
                  svg={c.garmentSvg ?? drawn[c.id]}
                  category={picking}
                  photo={resolveImageUrl(serverUrl, c.cutoutUrl ?? c.imageUrl)}
                />
              </Pressable>
            ))}
          </ScrollView>
        ))}


      <View style={styles.row}>
        <View style={styles.cell}>
          <Button
            title="추천으로 되돌리기"
            secondary
            disabled={!edited}
            onPress={() => setChanges(({ [set.setNo]: _, ...rest }) => rest)}
          />
        </View>
        <View style={styles.cell}>
          <Button title="다른 조합 보기" onPress={showOthers} disabled={loadingMore} />
        </View>
      </View>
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
  make: { alignSelf: 'stretch', paddingHorizontal: 12, paddingTop: 8 },
  drawing: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  row: { flexDirection: 'row', gap: 8 },
  cell: { flex: 1 },
  item: { flex: 1, maxWidth: 110, gap: 4, alignItems: 'center', padding: 6, borderRadius: 16, borderWidth: 2 },
  empty: { width: '100%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  remove: { position: 'absolute', top: 2, right: 2, width: 24, height: 24, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  choice: { width: 104, padding: 4, borderRadius: 18, borderWidth: 3 },
});
