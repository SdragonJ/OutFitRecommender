import * as ImagePicker from 'expo-image-picker';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api, resolveImageUrl } from '../api/client';
import { useAuth } from '../auth';
import { Button, Chip } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { useTheme } from '../theme';
import { CATEGORY_LABEL, COLOR_LABEL, Category, Clothes, SEASON_LABEL, Season } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'ClothesAdd'>;

/** 확인 화면의 옷 1벌: 서버가 분석해 둔 값으로 미리 채우고, 사용자가 고친다. */
interface Draft {
  clothes: Clothes;
  category?: Category;
  color?: string;
  season?: Season;
}

/**
 * 옷 등록: 사진 선택 → 서버가 AI 로 분석 (사람 2명 이상이면 거절) →
 * 사진 속 옷마다 한 장씩 "확인 카드" 로 보여 줌 → 사용자가 종류·색·계절을 확인/수정 → 저장.
 * 상의+하의가 같이 찍힌 사진은 카드 2장으로 나뉘어 나온다. 필요 없는 카드는 "이 옷 빼기" 로 지운다.
 */
export default function ClothesAddScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const { serverUrl, token } = useAuth();
  const [busy, setBusy] = useState(false);
  const [drafts, setDrafts] = useState<Draft[] | null>(null);

  const pick = async (fromCamera: boolean) => {
    const perm = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('권한이 필요해요', fromCamera ? '카메라 권한을 허용해 주세요.' : '사진 접근 권한을 허용해 주세요.');
      return;
    }
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7 };
    const result = fromCamera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (result.canceled) return;

    const asset = result.assets[0];
    setBusy(true);
    try {
      const list = await api.uploadClothes(serverUrl, token!, {
        uri: asset.uri,
        name: asset.fileName ?? 'clothes.jpg',
        type: asset.mimeType ?? 'image/jpeg',
      });
      // AI 제안(종류·색)을 기본 선택으로 채운다.
      setDrafts(list.map((c) => ({ clothes: c, category: c.aiCategory, color: c.color, season: c.season })));
    } catch (e) {
      // 사람이 여러 명이거나(422), 오늘 한도를 넘은 경우(429) 등은 서버가 이유를 문장으로 알려 준다.
      Alert.alert('사진을 등록하지 못했어요', (e as Error).message);
    } finally {
      setBusy(false);
    }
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
        });
      }
      navigation.goBack();
    } catch (e) {
      Alert.alert('저장 실패', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <View style={{ marginTop: 16 }}>
      <Text style={{ color: colors.subText, marginBottom: 8 }}>{title}</Text>
      <View style={styles.chips}>{children}</View>
    </View>
  );

  const canSave = !!drafts && drafts.every((d) => !!d.category);

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={styles.container}>
      {!drafts ? (
        <View style={{ gap: 10 }}>
          <Text style={{ color: colors.subText }}>
            옷만 펼쳐서 찍은 사진도, 입은 사진도 괜찮아요. 단, 사람은 한 명만 나와야 해요. 상의와 하의가 같이 찍혔으면 알아서 나눠 드려요.
          </Text>
          <Button title="카메라로 찍기" onPress={() => pick(true)} disabled={busy} />
          <Button title="갤러리에서 고르기" secondary onPress={() => pick(false)} disabled={busy} />
          {busy && (
            <View style={{ alignItems: 'center', gap: 8, marginTop: 8 }}>
              <ActivityIndicator color={colors.text} />
              <Text style={{ color: colors.subText }}>AI가 사진을 분석하고 있어요…</Text>
            </View>
          )}
        </View>
      ) : (
        <View>
          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 16 }}>
            옷 {drafts.length}벌을 찾았어요
          </Text>
          <Text style={{ color: colors.subText, marginTop: 4 }}>
            AI가 맞춰 둔 종류·색을 확인하고, 틀린 건 바꿔 주세요.
          </Text>

          {drafts.map((d, i) => (
            <View key={d.clothes.id} style={[styles.card, { borderColor: colors.border }]}>
              <Image
                source={{ uri: resolveImageUrl(serverUrl, d.clothes.imageUrl) }}
                style={[styles.preview, { backgroundColor: colors.card }]}
                resizeMode="contain"
              />
              {d.clothes.aiCategory && (
                <Text style={{ color: colors.subText, marginTop: 8 }}>
                  AI 제안: {CATEGORY_LABEL[d.clothes.aiCategory]}
                  {d.clothes.color ? ` · ${COLOR_LABEL[d.clothes.color] ?? d.clothes.color}` : ''}
                </Text>
              )}

              <Section title="종류 (필수)">
                {(Object.keys(CATEGORY_LABEL) as Category[]).map((c) => (
                  <Chip
                    key={c}
                    label={CATEGORY_LABEL[c]}
                    selected={d.category === c}
                    onPress={() => update(i, { category: c })}
                  />
                ))}
              </Section>
              <Section title="색">
                {Object.keys(COLOR_LABEL).map((k) => (
                  <Chip key={k} label={COLOR_LABEL[k]} selected={d.color === k} onPress={() => update(i, { color: k })} />
                ))}
              </Section>
              <Section title="계절">
                {(Object.keys(SEASON_LABEL) as Season[]).map((s) => (
                  <Chip key={s} label={SEASON_LABEL[s]} selected={d.season === s} onPress={() => update(i, { season: s })} />
                ))}
              </Section>

              <View style={{ marginTop: 16 }}>
                <Button title="이 옷 빼기" secondary onPress={() => remove(i)} disabled={busy} />
              </View>
            </View>
          ))}

          <View style={{ marginTop: 24 }}>
            <Button title={`${drafts.length}벌 저장`} onPress={save} disabled={busy || !canSave} />
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 40 },
  card: { borderWidth: 1, borderRadius: 14, padding: 12, marginTop: 16 },
  preview: { width: '100%', aspectRatio: 1, borderRadius: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
