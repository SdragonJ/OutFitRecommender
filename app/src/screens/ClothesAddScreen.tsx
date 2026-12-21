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

/**
 * 옷 등록: 사진 선택 → 업로드(AI 제안) → 사용자가 종류·색·계절을 확인/수정 → 저장.
 * AI 분석은 아직 stub 이라 aiCategory 는 임의 값이다 (FEATURE_SPEC §2, 2단계에서 실제 연결).
 */
export default function ClothesAddScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const { serverUrl, token } = useAuth();
  const [busy, setBusy] = useState(false);
  const [uploaded, setUploaded] = useState<Clothes | null>(null);
  const [category, setCategory] = useState<Category | undefined>();
  const [color, setColor] = useState<string | undefined>();
  const [season, setSeason] = useState<Season | undefined>();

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
      const c = await api.uploadClothes(serverUrl, token!, {
        uri: asset.uri,
        name: asset.fileName ?? 'clothes.jpg',
        type: asset.mimeType ?? 'image/jpeg',
      });
      setUploaded(c);
      setCategory(c.aiCategory); // AI 제안을 기본 선택으로
    } catch (e) {
      Alert.alert('업로드 실패', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!uploaded || !category) return;
    setBusy(true);
    try {
      await api.patchClothes(serverUrl, token!, uploaded.id, { category, color, season });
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

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={styles.container}>
      {!uploaded ? (
        <View style={{ gap: 10 }}>
          <Text style={{ color: colors.subText }}>배경이 단순한 옷 사진 1장을 올려 주세요.</Text>
          <Button title="카메라로 찍기" onPress={() => pick(true)} disabled={busy} />
          <Button title="갤러리에서 고르기" secondary onPress={() => pick(false)} disabled={busy} />
          {busy && <ActivityIndicator color={colors.text} />}
        </View>
      ) : (
        <View>
          <Image
            source={{ uri: resolveImageUrl(serverUrl, uploaded.imageUrl) }}
            style={[styles.preview, { backgroundColor: colors.card }]}
          />
          {uploaded.aiCategory && (
            <Text style={{ color: colors.subText, marginTop: 8 }}>
              AI 제안: {CATEGORY_LABEL[uploaded.aiCategory]} — 틀리면 바꿔 주세요
            </Text>
          )}

          <Section title="종류 (필수)">
            {(Object.keys(CATEGORY_LABEL) as Category[]).map((c) => (
              <Chip key={c} label={CATEGORY_LABEL[c]} selected={category === c} onPress={() => setCategory(c)} />
            ))}
          </Section>
          <Section title="색">
            {Object.keys(COLOR_LABEL).map((k) => (
              <Chip key={k} label={COLOR_LABEL[k]} selected={color === k} onPress={() => setColor(k)} />
            ))}
          </Section>
          <Section title="계절">
            {(Object.keys(SEASON_LABEL) as Season[]).map((s) => (
              <Chip key={s} label={SEASON_LABEL[s]} selected={season === s} onPress={() => setSeason(s)} />
            ))}
          </Section>

          <View style={{ marginTop: 24 }}>
            <Button title="저장" onPress={save} disabled={busy || !category} />
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 40 },
  preview: { width: '100%', aspectRatio: 1, borderRadius: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
