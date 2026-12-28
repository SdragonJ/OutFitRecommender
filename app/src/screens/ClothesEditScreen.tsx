import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { api, resolveImageUrl } from '../api/client';
import { useAuth } from '../auth';
import ClothesFields, { ClothesValues } from '../components/ClothesFields';
import GarmentThumb from '../components/GarmentThumb';
import PhotoWithBoxes from '../components/PhotoWithBoxes';
import { Button } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { useTheme } from '../theme';
import { CATEGORY_LABEL } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'ClothesEdit'>;

/** 저장한 옷 수정. 종류(상의·하의 등)를 바꾸면 서버가 옷 그림을 지우므로 뒤에서 다시 그린다. */
export default function ClothesEditScreen({ navigation, route }: Props) {
  const { colors } = useTheme();
  const { serverUrl, token } = useAuth();
  const { clothes } = route.params;
  const [busy, setBusy] = useState(false);
  const [value, setValue] = useState<ClothesValues>({
    category: clothes.category,
    color: clothes.color,
    season: clothes.season,
    subType: clothes.subType,
    pattern: clothes.pattern,
    warmth: clothes.warmth,
    formality: clothes.formality,
    target: clothes.target,
  });

  const run = async (title: string, work: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await work();
      navigation.goBack();
    } catch (e) {
      Alert.alert(title, (e as Error).message);
      setBusy(false);
    }
  };

  const save = () =>
    run('저장 실패', async () => {
      await api.patchClothes(serverUrl, token!, clothes.id, value);
      if (value.category !== clothes.category || !clothes.garmentSvg) {
        void api.drawGarment(serverUrl, token!, clothes.id).catch(() => {});
      }
    });

  const remove = () =>
    Alert.alert('삭제할까요?', '이 옷을 옷장에서 지워요.', [
      { text: '취소', style: 'cancel' },
      { text: '삭제', style: 'destructive', onPress: () => run('삭제 실패', () => api.deleteClothes(serverUrl, token!, clothes.id)) },
    ]);

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      {clothes.box && (
        <PhotoWithBoxes
          uri={resolveImageUrl(serverUrl, clothes.imageUrl)}
          marks={[{ label: value.category ? CATEGORY_LABEL[value.category] : '옷', box: clothes.box }]}
        />
      )}
      <View style={{ width: clothes.box ? '40%' : '70%', alignSelf: 'center', marginTop: 12 }}>
        <GarmentThumb
          svg={clothes.garmentSvg}
          category={clothes.category}
          photo={resolveImageUrl(serverUrl, clothes.cutoutUrl ?? clothes.imageUrl)}
        />
      </View>
      <ClothesFields value={value} onChange={(patch) => setValue((v) => ({ ...v, ...patch }))} />
      <View style={{ marginTop: 24, gap: 8 }}>
        <Button title="저장" onPress={save} disabled={busy || !value.category} />
        <Button title="이 옷 삭제" secondary onPress={remove} disabled={busy} />
      </View>
    </ScrollView>
  );
}
