import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api, resolveImageUrl } from '../api/client';
import { useAuth } from '../auth';
import { characterImage, fits, useCharacter } from '../character';
import CharacterPicker from '../components/CharacterPicker';
import HeartButton from '../components/HeartButton';
import LookOverlay, { lookUris } from '../components/LookOverlay';
import OutfitPicker from '../components/OutfitPicker';
import { Button, Chip } from '../components/ui';
import { LookImage } from '../components/LookImage';
import { currentCoords } from '../location';
import type { RootStackParamList } from '../navigation/types';
import { useTheme } from '../theme';
import { CATEGORY_LABEL, Category, Clothes, isDress } from '../types';

const SLOT_ORDER: Category[] = ['OUTER', 'TOP', 'BOTTOM', 'SHOES'];

type Props = NativeStackScreenProps<RootStackParamList, 'TryOn'>;

// 자동 만들기에서 고르는 느낌. 값은 백엔드 ScoringRules.STYLES 와 같다.
const STYLES = [
  { id: 'PURE', label: '청순하게' },
  { id: 'MATURE', label: '어른스럽게' },
  { id: 'CUTE', label: '귀엽게' },
  { id: 'NEAT', label: '단정하게' },
];

const comboKey = (ids: number[]) => [...ids].sort((a, b) => a - b).join(',');

/** 코디 만들기(D20): 내 옷을 눌러 캐릭터에 바로 입혀 본다. '코디 만들기' 버튼으로 착용 이미지를 만든다. */
export default function TryOnScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const { serverUrl, token } = useAuth();
  const { character, setCharacterId } = useCharacter();
  const [items, setItems] = useState<Clothes[]>([]);
  const [loading, setLoading] = useState(true);
  const [worn, setWorn] = useState<Partial<Record<Category, number>>>({}); // 슬롯 → 옷 id
  const [drawing, setDrawing] = useState<number[]>([]); // 지금 그림을 만드는 중인 옷 id
  const scroll = useRef<React.ElementRef<typeof ScrollView>>(null);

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
    setWorn((w) => {
      const next = { ...w, [slot]: c.id };
      // 원피스와 하의는 같이 입지 않는다
      if (slot === 'TOP' && isDress(c)) next.BOTTOM = undefined;
      if (slot === 'BOTTOM' && isDress(items.find((x) => x.id === w.TOP))) next.TOP = undefined;
      return next;
    });
    if (c.cutoutUrl || c.garmentSvg || drawing.includes(c.id)) return;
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

  // 실사 착용 이미지. "캐릭터:옷id들" → 결과. 빈 객체는 저장해 둔 것이 없다는 뜻
  const [photos, setPhotos] = useState<Record<string, { url?: string; error?: string; loading?: boolean }>>({});
  const ids = SLOT_ORDER.flatMap((slot) =>
    items.some((c) => c.id === worn[slot] && fits(c.target, character)) ? [worn[slot]!] : [],
  );
  const photoKey = ids.length > 0 ? `${character}:${ids.join(',')}` : undefined;
  const photo = photoKey ? photos[photoKey] : undefined;

  /** cachedOnly 면 저장해 둔 이미지만 찾고, 아니면 새로 만든다(비용 발생). */
  const loadPhoto = (key: string, cachedOnly: boolean) => {
    if (!cachedOnly) setPhotos((p) => ({ ...p, [key]: { loading: true } }));
    api
      .customImage(serverUrl, token!, ids, character, cachedOnly)
      .then(({ imageUrl }) => {
        // 자동 만들기 결과를 고치며 새로 만든 이미지도 저장을 고르기 전까지는 임시다
        if (!cachedOnly && auto && imageUrl) {
          pending.current.push(imageUrl);
          if (left.current) return discard();
        }
        setPhotos((p) => ({ ...p, [key]: imageUrl ? { url: imageUrl } : {} }));
      })
      .catch((e: Error) => setPhotos((p) => ({ ...p, [key]: { error: e.message } })));
  };

  // 만들어 둔 조합이면 버튼 없이 바로 보여 준다
  useEffect(() => {
    if (photoKey && !photos[photoKey]) loadPhoto(photoKey, true);
  }, [photoKey]);

  // 자동 만들기: 결과를 먼저 보여 주고 저장·취소를 고른다. 서버는 만들 때 저장하므로 취소하면 지운다.
  const [auto, setAuto] = useState<'making' | 'review'>(); // review: 결과를 보며 고치는 중
  const pending = useRef<string[]>([]); // 아직 저장을 고르지 않은 이미지
  const seen = useRef<number[]>([]); // 이미 제안한 추천 (같은 조합을 다시 내지 않게)
  const left = useRef(false);
  const [style, setStyle] = useState<string>();
  // 느낌이나 캐릭터를 바꾸면 처음부터 다시 고른다
  useEffect(() => {
    seen.current = [];
  }, [style, character]);
  /** 임시 이미지를 지운다. keepUrl 은 남긴다. */
  const discard = (keepUrl?: string) => {
    const urls = pending.current.filter((url) => url !== keepUrl);
    pending.current = [];
    if (urls.length === 0) return;
    setPhotos((p) => Object.fromEntries(Object.entries(p).filter(([, v]) => !v.url || !urls.includes(v.url))));
    api.deleteSaved(serverUrl, token!, urls).catch((e: Error) => Alert.alert('임시 이미지를 지우지 못했어요', e.message));
  };
  // 고르지 않고 화면을 나가면 취소로 본다
  useEffect(() => () => {
    left.current = true;
    discard();
  }, []);

  const makeAuto = async () => {
    setAuto('making');
    try {
      const [saved, likes] = await Promise.all([
        api.savedOutfits(serverUrl, token!, character),
        api.likes(serverUrl, token!, character),
      ]);
      // 이미 만든(또는 하트 친) 조합은 뺀다. 취소할 때 기존 코디가 지워지지 않는다.
      const made = new Set([...saved.map((o) => comboKey(o.clothesIds)), ...likes.map(comboKey)]);
      const coords = await currentCoords();
      let next: number[] | undefined;
      for (let i = 0; i < 5 && !next; i++) {
        const r = await api.recommend(serverUrl, token!, '약속', style === 'NEAT' ? '포멀' : '캐주얼', coords, seen.current, style);
        seen.current.push(r.recommendationId);
        next = r.sets.map((s) => s.items.map((x) => x.clothes.id)).find((c) => !made.has(comboKey(c)));
      }
      if (!next) throw new Error('새로 만들 조합이 없어요. 옷을 더 등록해 주세요.');
      if (left.current) return;
      const { imageUrl } = await api.customImage(serverUrl, token!, next, character, false);
      pending.current = [imageUrl!];
      if (left.current) return discard();
      const picked = items.filter((c) => next!.includes(c.id));
      const key = `${character}:${SLOT_ORDER.flatMap((slot) => picked.find((c) => c.category === slot)?.id ?? []).join(',')}`;
      setPhotos((p) => ({ ...p, [key]: { url: imageUrl } }));
      setWorn(Object.fromEntries(picked.map((c) => [c.category!, c.id])));
      setAuto('review');
    } catch (e) {
      setAuto(undefined);
      Alert.alert('자동으로 만들지 못했어요', (e as Error).message);
    }
  };

  const [done, setDone] = useState(false); // 저장 완료 알림. 잠깐 보였다가 저절로 꺼진다
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => setDone(false), 1500);
    return () => clearTimeout(timer);
  }, [done]);

  const keep = () => {
    discard(photo?.url); // 지금 보이는 것만 저장하고, 고치기 전 이미지는 지운다
    setAuto(undefined);
    setDone(true);
  };

  const cancel = () => {
    discard();
    if (photoKey) setPhotos(({ [photoKey]: _, ...rest }) => rest);
    setWorn({});
    setAuto(undefined);
  };

  const wearable = items.filter((c) => fits(c.target, character));
  const wornClothes: Partial<Record<Category, Clothes>> = {};
  for (const c of wearable) if (worn[c.category!] === c.id) wornClothes[c.category!] = c;
  // 신발은 내 옷장에 있을 때만 칸을 만든다
  const slots = SLOT_ORDER.filter((slot) => slot !== 'SHOES' || wearable.some((c) => c.category === slot));

  return (
    <>
    <ScrollView ref={scroll} style={{ backgroundColor: colors.bg }} contentContainerStyle={styles.container}>
      {!auto && (
        <View style={styles.chips}>
          <CharacterPicker character={character} onChange={setCharacterId} />
          <View style={{ flex: 1 }} />
          <Chip label="처음 모습" onPress={() => setWorn({})} />
        </View>
      )}

      <View style={[styles.stage, { backgroundColor: colors.soft }]}>
        {/* 만들어 둔 착용 이미지가 없으면 첫 화면과 같은 기본 캐릭터 그림 */}
        <LookImage
          uri={photoKey && !photo ? undefined : photo?.url ? resolveImageUrl(serverUrl, photo.url) : characterImage(serverUrl, character)}
          style={styles.base}
          resizeMode="contain"
          preload={lookUris(serverUrl, SLOT_ORDER.flatMap((slot) => (wornClothes[slot] ? [{ ...wornClothes[slot]!, slot }] : [])))}
        >
          <LookOverlay
            items={SLOT_ORDER.flatMap((slot) => {
              const c = wornClothes[slot];
              return c ? [{ ...c, slot }] : [];
            })}
          />
          {!auto && ids.length > 0 && <HeartButton clothesIds={ids} character={character} />}
        </LookImage>
        {drawing.length > 0 && (
          <View style={styles.busy}>
            <ActivityIndicator color="#4a3238" size="small" />
            <Text style={{ color: '#4a3238', fontSize: 12 }}>옷을 그리는 중이에요 (처음 한 번만)</Text>
          </View>
        )}
      </View>

      {photo?.error && <Text style={{ color: colors.subText, fontSize: 12 }}>{photo.error}</Text>}
      {auto === 'review' ? (
        <>
          <View style={styles.answer}>
            <View style={{ flex: 1 }}>
              <Button title="저장" disabled={!photo?.url} onPress={keep} />
            </View>
            <View style={{ flex: 1 }}>
              <Button title="취소" secondary disabled={photo?.loading} onPress={cancel} />
            </View>
          </View>
          {photoKey && !photo?.url && (
            <Button
              title={photo?.loading ? '입혀 보는 중이에요 (약 20초)' : '바꾼 옷으로 다시 만들기'}
              disabled={!photo || photo.loading}
              onPress={() => loadPhoto(photoKey, false)}
            />
          )}
        </>
      ) : (
        <>
          {!auto && (
            <>
              <Text style={{ color: colors.text, fontWeight: '700' }}>어떤 느낌으로 만들까요?</Text>
              <View style={styles.styleRow}>
                {STYLES.map((s) => (
                  <Chip key={s.id} fill label={s.label} selected={style === s.id} onPress={() => setStyle(s.id)} />
                ))}
              </View>
            </>
          )}
          <Button
            title={auto ? '자동으로 만드는 중이에요 (약 20초)' : style ? '자동 만들기' : '느낌을 먼저 골라 주세요'}
            disabled={!style || !!auto || loading || items.length === 0 || photo?.loading}
            onPress={makeAuto}
          />
        </>
      )}
      {!auto && photoKey && !photo?.url && (
        <Button
          title={photo?.loading ? '입혀 보는 중이에요 (약 20초)' : '코디 만들기'}
          disabled={photo?.loading}
          onPress={() => loadPhoto(photoKey, false)}
        />
      )}

      {auto === 'making' ? null : loading ? (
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
          onPick={(c) => !photo?.loading && pick(c)}
          onOpen={() => scroll.current?.scrollToEnd({ animated: true })}
          onRemove={(slot) => !photo?.loading && setWorn((w) => ({ ...w, [slot]: undefined }))}
        />
      )}
    </ScrollView>
      <Modal visible={done} transparent animationType="fade" onRequestClose={() => setDone(false)}>
        <View style={styles.toastArea}>
          <Text style={styles.toast}>저장 완료했어요</Text>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  stage: { aspectRatio: 3 / 4, alignItems: 'center', justifyContent: 'center', borderRadius: 24, overflow: 'hidden' },
  base: { width: '100%', height: '100%' },
  answer: { flexDirection: 'row', gap: 8 },
  styleRow: { flexDirection: 'row', gap: 6 },
  toastArea: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  toast: { color: '#FFFFFF', backgroundColor: 'rgba(0,0,0,0.8)', paddingHorizontal: 24, paddingVertical: 14, borderRadius: 14, overflow: 'hidden', fontSize: 15 },
  busy: { position: 'absolute', bottom: 8, flexDirection: 'row', alignItems: 'center', gap: 6 },
});
