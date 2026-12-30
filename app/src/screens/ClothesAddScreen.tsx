import * as ImagePicker from 'expo-image-picker';
import { usePreventRemove } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api, resolveImageUrl } from '../api/client';
import { useAuth } from '../auth';
import ClothesFields, { ClothesValues } from '../components/ClothesFields';
import PhotoWithBoxes from '../components/PhotoWithBoxes';
import { Button } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { useTheme } from '../theme';
import {
  CATEGORY_LABEL,
  COLOR_LABEL,
  Clothes,
  FORMALITY_LABEL,
  PATTERN_LABEL, TARGET_LABEL,
  SEASON_LABEL,
  WARMTH_LABEL,
} from '../types';

// 한 번에 고를 수 있는 사진 수 (하루 분석 한도 20장 안에서)
const MAX_PHOTOS = 10;

type Props = NativeStackScreenProps<RootStackParamList, 'ClothesAdd'>;

/** 확인 화면의 옷 1벌: 서버가 분석해 둔 값으로 미리 채우고, 사용자가 고친다. */
interface Draft extends ClothesValues {
  clothes: Clothes;
}

/** AI 분석 결과를 한눈에 읽을 수 있게 줄로 만든다. */
const summary = (d: Draft) =>
  [
    `착용 대상: ${TARGET_LABEL[d.target ?? 'UNISEX']}`,
    `색: ${d.color ? COLOR_LABEL[d.color] ?? d.color : '모름'}`,
    `세부 종류: ${d.subType || '모름'}`,
    `무늬: ${d.pattern ? PATTERN_LABEL[d.pattern] : '모름'}`,
    `두께: ${d.warmth ? WARMTH_LABEL[d.warmth] : '모름'}`,
    `격식: ${d.formality ? FORMALITY_LABEL[d.formality] : '모름'}`,
    ...(d.season ? [`계절: ${SEASON_LABEL[d.season]}`] : []),
  ].join('\n');

/**
 * 옷 등록: 사진 선택 → 서버가 AI 로 분석 (사람 2명 이상이면 거절) →
 * 원본 사진에 옷 위치를 빨간 네모로 표시하고 분석 결과를 보여 줌 → 사용자가 확인/수정 → 저장.
 * 상의+하의가 같이 찍힌 사진은 사진 1장에 표시 2개로 나온다. 필요 없는 카드는 "이 옷 빼기" 로 지운다.
 */
/** 사진 한 장 분석에 걸리는 대략의 시간 (2026.12.29 로그: 보통 3~5초, 옷이 많으면 8초) */
const SECONDS_PER_PHOTO = 5;

export default function ClothesAddScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const { serverUrl, token } = useAuth();
  const [busy, setBusy] = useState(false);
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [progress, setProgress] = useState(''); // 여러 장일 때 "2/5"
  const [editing, setEditing] = useState<number>(); // 고치기를 연 옷 id
  const [saved, setSaved] = useState(false);
  const [making, setMaking] = useState<number[]>([]); // 옷 이미지를 만드는 중인 옷 id

  const setCutout = (id: number, cutoutUrl: string | undefined) =>
    setDrafts((ds) => ds && ds.map((d) => (d.clothes.id === id ? { ...d, clothes: { ...d.clothes, cutoutUrl } } : d)));

  const makeImage = async (id: number) => {
    setMaking((ids) => (ids.includes(id) ? ids : [...ids, id]));
    try {
      setCutout(id, (await api.makeProduct(serverUrl, token!, id)).cutoutUrl);
    } catch (e) {
      Alert.alert('옷 이미지를 만들지 못했어요', (e as Error).message);
    } finally {
      setMaking((ids) => ids.filter((x) => x !== id));
    }
  };

  /** 고친 종류·색·이름을 먼저 저장해야 다시 만든 이미지에 반영된다. */
  const remake = async (d: Draft) => {
    const { clothes, ...values } = d;
    try {
      await api.patchClothes(serverUrl, token!, clothes.id, values);
    } catch (e) {
      Alert.alert('저장 실패', (e as Error).message);
      return;
    }
    await makeImage(clothes.id);
  };

  const useOriginal = async (id: number) => {
    try {
      await api.removeProduct(serverUrl, token!, id);
      setCutout(id, undefined);
    } catch (e) {
      Alert.alert('되돌리지 못했어요', (e as Error).message);
    }
  };

  // 분석 중이거나 저장 전에 나가면 "미확정" 옷이 남아, 다시 올릴 때 두 벌이 된다.
  usePreventRemove(!saved && (busy || !!drafts), ({ data }) => {
    if (busy || making.length > 0) {
      Alert.alert('잠시만요', '사진을 처리하는 중이에요. 끝난 뒤에 나가 주세요.');
      return;
    }
    Alert.alert('저장하지 않고 나갈까요?', '방금 올린 옷은 지워져요.', [
      { text: '계속 확인', style: 'cancel' },
      {
        text: '지우고 나가기',
        style: 'destructive',
        onPress: async () => {
          for (const d of drafts ?? []) await api.deleteClothes(serverUrl, token!, d.clothes.id).catch(() => {});
          navigation.dispatch(data.action);
        },
      },
    ]);
  });

  // 저장이 끝난 뒤(나가기 막기가 풀린 다음) 옷장으로 돌아간다.
  useEffect(() => {
    if (saved) navigation.goBack();
  }, [saved, navigation]);

  const pick = async (fromCamera: boolean) => {
    const perm = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('권한이 필요해요', fromCamera ? '카메라 권한을 허용해 주세요.' : '사진 접근 권한을 허용해 주세요.');
      return;
    }
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7 };
    const result = fromCamera
      ? await ImagePicker.launchCameraAsync(opts)
      : await ImagePicker.launchImageLibraryAsync({ ...opts, allowsMultipleSelection: true, selectionLimit: MAX_PHOTOS });
    if (result.canceled) return;

    // 한 장씩 차례로 올린다. 실패한 사진이 있어도 나머지는 계속한다.
    const assets = result.assets.slice(0, MAX_PHOTOS);
    const found: Draft[] = [];
    const errors: string[] = [];
    setBusy(true);
    for (const [n, asset] of assets.entries()) {
      const left = (assets.length - n) * SECONDS_PER_PHOTO;
      const time = left < 60 ? `${left}초` : `${Math.ceil(left / 60)}분`;
      setProgress(`${assets.length > 1 ? `${n + 1}/${assets.length} · ` : ''}약 ${time} 남았어요`);
      try {
        const list = await api.uploadClothes(serverUrl, token!, {
          uri: asset.uri,
          name: asset.fileName ?? 'clothes.jpg',
          type: asset.mimeType ?? 'image/jpeg',
        });
        // AI 제안(종류·색)을 기본 선택으로 채운다.
        found.push(
          ...list.map((c) => ({
            clothes: c,
            category: c.aiCategory,
            color: c.color,
            season: c.season,
            subType: c.subType,
            pattern: c.pattern,
            warmth: c.warmth,
            formality: c.formality,
            target: c.target,
          })),
        );
      } catch (e) {
        // 사람이 여러 명이거나(422), 오늘 한도를 넘은 경우(429) 등은 서버가 이유를 문장으로 알려 준다.
        errors.push(assets.length > 1 ? `${n + 1}번째 사진: ${(e as Error).message}` : (e as Error).message);
      }
    }
    setBusy(false);
    setProgress('');
    if (found.length > 0) {
      setDrafts(found);
      // 찾은 옷마다 상품 이미지를 한 벌씩 만든다
      setMaking(found.map((d) => d.clothes.id));
      void (async () => {
        for (const d of found) await makeImage(d.clothes.id);
      })();
    }
    if (errors.length > 0) Alert.alert(`사진 ${errors.length}장을 등록하지 못했어요`, errors.join('\n'));
  };

  const update = (i: number, patch: Partial<Omit<Draft, 'clothes'>>) =>
    setDrafts((ds) => ds!.map((d, idx) => (idx === i ? { ...d, ...patch } : d)));

  const remove = async (i: number) => {
    const d = drafts![i];
    setBusy(true);
    try {
      await api.deleteClothes(serverUrl, token!, d.clothes.id);
      const rest = drafts!.filter((_, idx) => idx !== i);
      if (rest.length === 0) {
        setDrafts(null); // 다 뺐으면 처음 화면으로
      } else {
        setDrafts(rest);
      }
    } catch (e) {
      Alert.alert('삭제 실패', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!drafts) return;
    setBusy(true);
    try {
      for (const d of drafts) {
        await api.patchClothes(serverUrl, token!, d.clothes.id, {
          category: d.category,
          color: d.color,
          season: d.season,
          subType: d.subType,
          pattern: d.pattern,
          warmth: d.warmth,
          formality: d.formality,
          target: d.target,
        });
      }
      // 옷 그림은 뒤에서 그린다(기다리지 않음). 실패하면 추천 화면에서 다시 시도한다.
      void (async () => {
        for (const d of drafts) if (!d.clothes.cutoutUrl) await api.drawGarment(serverUrl, token!, d.clothes.id).catch(() => {});
      })();
      setSaved(true);
    } catch (e) {
      Alert.alert('저장 실패', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const canSave = !!drafts && making.length === 0 && drafts.every((d) => !!d.category);

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={styles.container}>
      {!drafts ? (
        <View style={{ gap: 10 }}>
          <Text style={{ color: colors.subText }}>
            옷만 펼쳐서 찍은 사진도, 입은 사진도 괜찮아요. 단, 사람은 한 명만 나와야 해요. 상의와 하의가 같이 찍혔으면 알아서 나눠 드려요.
          </Text>
          <Button title="카메라로 찍기" onPress={() => pick(true)} disabled={busy} />
          <Button title="갤러리에서 고르기 (여러 장 가능)" secondary onPress={() => pick(false)} disabled={busy} />
          {busy && (
            <View style={{ alignItems: 'center', gap: 8, marginTop: 8 }}>
              <ActivityIndicator color={colors.text} />
              <Text style={{ color: colors.subText }}>AI가 사진을 분석하고 있어요… {progress}</Text>
            </View>
          )}
        </View>
      ) : (
        <View>
          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 16 }}>
            옷 {drafts.length}벌을 찾았어요
          </Text>
          <Text style={{ color: colors.subText, marginTop: 4 }}>
            만든 옷 이미지와 분석 결과를 확인해 주세요. 옷이 다르면 "다시 만들기", 글이 틀리면 "고치기"를 눌러 주세요.
          </Text>

          {[...new Set(drafts.map((d) => d.clothes.imageUrl))].map((photo) => {
            // 같은 사진에서 나온 옷끼리 묶어, 사진 1장 아래에 옷별 분석 결과를 늘어놓는다.
            const group = drafts.map((d, i) => ({ d, i })).filter(({ d }) => d.clothes.imageUrl === photo);
            const name = (d: Draft, i: number) => `${i + 1} ${d.category ? CATEGORY_LABEL[d.category] : '옷'}`;
            return (
              <View key={photo} style={[styles.card, { borderColor: colors.border }]}>
                <PhotoWithBoxes
                  uri={resolveImageUrl(serverUrl, photo)}
                  marks={group.map(({ d, i }) => ({ label: name(d, i), box: d.clothes.box }))}
                />
                {group.map(({ d, i }) => (
                  <View key={d.clothes.id} style={[styles.result, { borderColor: colors.border }]}>
                    <Text style={{ color: '#e5243b', fontWeight: '700', fontSize: 15 }}>{name(d, i)}</Text>
                    {making.includes(d.clothes.id) ? (
                      <View style={styles.making}>
                        <ActivityIndicator color={colors.text} />
                        <Text style={{ color: colors.subText, fontSize: 12 }}>옷 이미지를 만드는 중이에요 (약 20초)</Text>
                      </View>
                    ) : (
                      <>
                        {d.clothes.cutoutUrl && (
                          <Image
                            source={{ uri: resolveImageUrl(serverUrl, d.clothes.cutoutUrl) }}
                            style={[styles.product, { backgroundColor: colors.soft }]}
                            resizeMode="contain"
                          />
                        )}
                        <View style={styles.actions}>
                          <Button title={d.clothes.cutoutUrl ? '다시 만들기' : '옷 이미지 만들기'} secondary onPress={() => remake(d)} />
                          {d.clothes.cutoutUrl && <Button title="원본 사진 쓰기" secondary onPress={() => useOriginal(d.clothes.id)} />}
                        </View>
                      </>
                    )}
                    <Text style={{ color: colors.text, marginTop: 8, lineHeight: 20 }}>{summary(d)}</Text>
                    {editing === d.clothes.id && <ClothesFields value={d} onChange={(patch) => update(i, patch)} />}
                    <View style={styles.actions}>
                      <Button
                        title={editing === d.clothes.id ? '고치기 끝' : '고치기'}
                        secondary
                        onPress={() => setEditing(editing === d.clothes.id ? undefined : d.clothes.id)}
                      />
                      <Button title="이 옷 빼기" secondary onPress={() => remove(i)} disabled={busy || making.includes(d.clothes.id)} />
                    </View>
                  </View>
                ))}
              </View>
            );
          })}

          <View style={{ marginTop: 24 }}>
            <Button title={`맞아요, ${drafts.length}벌 저장`} onPress={save} disabled={busy || !canSave} />
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 40 },
  card: { borderWidth: 1.5, borderRadius: 20, padding: 12, marginTop: 16 },
  result: { borderTopWidth: 1.5, marginTop: 12, paddingTop: 12 },
  making: { alignItems: 'center', gap: 6, paddingVertical: 24 },
  product: { width: '100%', height: 260, borderRadius: 16, marginTop: 8 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 12 },
});
