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

  const [cutout, setCutout] = useState(clothes.cutoutUrl);
  const [making, setMaking] = useState(false);

  /** 옷 이미지를 새로 만든다. 마음에 들지 않으면 원본 사진으로 되돌릴 수 있다. */
  const make = () =>
    Alert.alert('옷 이미지를 만들까요?', '이 옷이 들어간 저장된 착용 이미지는 지워지고 다시 만들어야 해요.', [
      { text: '취소', style: 'cancel' },
      {
        text: '만들기',
        onPress: async () => {
          setMaking(true);
          try {
            // 바꾼 종류·색·이름이 반영되도록 먼저 저장한다
            await api.patchClothes(serverUrl, token!, clothes.id, value);
            setCutout((await api.makeProduct(serverUrl, token!, clothes.id)).cutoutUrl);
          } catch (e) {
            Alert.alert('옷 이미지를 만들지 못했어요', (e as Error).message);
          } finally {
            setMaking(false);
          }
        },
      },
    ]);

  const useOriginal = async () => {
    setMaking(true);
    try {
      await api.removeProduct(serverUrl, token!, clothes.id);
      setCutout(undefined);
    } catch (e) {
      Alert.alert('되돌리지 못했어요', (e as Error).message);
    } finally {
      setMaking(false);
    }
  };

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
      if (!cutout && (value.category !== clothes.category || !clothes.garmentSvg)) {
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
          photo={resolveImageUrl(serverUrl, clothes.imageUrl)}
          cutout={resolveImageUrl(serverUrl, cutout)}
        />
      </View>
      <View style={{ marginVertical: 12, gap: 8 }}>
        <Button
          title={making ? '만드는 중이에요 (약 20초)' : cutout ? '옷 이미지 다시 만들기' : '옷 이미지 만들기'}
          secondary
          onPress={make}
          disabled={making || busy || !value.category}
        />
        {cutout && <Button title="원본 사진 쓰기" secondary onPress={useOriginal} disabled={making || busy} />}
      </View>
      <ClothesFields value={value} onChange={(patch) => setValue((v) => ({ ...v, ...patch }))} />
      <View style={{ marginTop: 24, gap: 8 }}>
        <Button title="저장" onPress={save} disabled={busy || making || !value.category} />
        <Button title="이 옷 삭제" secondary onPress={remove} disabled={busy || making} />
      </View>
    </ScrollView>
  );
}
