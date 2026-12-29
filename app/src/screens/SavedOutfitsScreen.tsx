import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api, resolveImageUrl } from '../api/client';
import { useAuth } from '../auth';
import { CHARACTERS, useCharacter } from '../character';
import CharacterPicker from '../components/CharacterPicker';
import type { RootStackParamList } from '../navigation/types';
import { useTheme } from '../theme';
import type { Clothes, SavedOutfit } from '../types';

const SEASON_LABEL: Record<string, string> = { spring: '봄', summer: '여름', fall: '가을', winter: '겨울' };

/** 코디 보관함: 만들어 둔 착용 이미지를 모아 본다. 새로 만들지 않아 비용이 들지 않는다. */
export default function SavedOutfitsScreen({ route }: NativeStackScreenProps<RootStackParamList, 'SavedOutfits'>) {
  const today = !!route.params?.today; // 오늘 새로 만든 조합 (캐릭터 구분 없이)
  const { colors } = useTheme();
  const { serverUrl, token } = useAuth();
  const { character, setCharacterId } = useCharacter();
  const [list, setList] = useState<{ character: string; items: SavedOutfit[]; error?: string }>();
  const [closet, setCloset] = useState<Clothes[]>([]);
  const [open, setOpen] = useState<string>(); // 크게 보는 이미지

  useFocusEffect(
    useCallback(() => {
      let stopped = false;
      const outfits = today
        ? Promise.all(CHARACTERS.map((c) => api.savedOutfits(serverUrl, token!, c.id, true))).then((all) => all.flat())
        : api.savedOutfits(serverUrl, token!, character);
      Promise.all([outfits, api.listClothes(serverUrl, token!)])
        .then(([items, clothes]) => {
          if (stopped) return;
          setCloset(clothes);
          setList({ character, items });
        })
        .catch((e: Error) => !stopped && setList({ character, items: [], error: e.message }));
      return () => {
        stopped = true;
      };
    }, [serverUrl, token, character, today]),
  );

  const ready = list?.character === character;
  const names = (ids: number[]) =>
    ids.map((id) => closet.find((c) => c.id === id)?.subType ?? '삭제한 옷').join(' · ');

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, gap: 12 }}>
      {!today && <CharacterPicker character={character} onChange={setCharacterId} />}
      {!ready ? (
        <ActivityIndicator color={colors.text} />
      ) : list.items.length === 0 ? (
        <Text style={{ color: colors.subText, textAlign: 'center' }}>
          {list.error ?? '아직 저장된 코디가 없어요. 추천 결과에서 ‘입혀보기’를 누르면 여기에 모여요.'}
        </Text>
      ) : (
        <View style={styles.grid}>
          {list.items.map((o) => (
            <Pressable key={o.imageUrl} style={styles.card} onPress={() => setOpen(o.imageUrl)}>
              <Image source={{ uri: resolveImageUrl(serverUrl, o.imageUrl) }} style={styles.photo} />
              <Text style={{ color: colors.subText, fontSize: 12 }} numberOfLines={2}>
                {o.season ? `[${SEASON_LABEL[o.season]}] ` : ''}
                {names(o.clothesIds)}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
      <Modal visible={!!open} transparent animationType="fade" onRequestClose={() => setOpen(undefined)}>
        <Pressable style={styles.viewer} onPress={() => setOpen(undefined)} accessibilityLabel="닫기">
          {open && <Image source={{ uri: resolveImageUrl(serverUrl, open) }} style={styles.full} resizeMode="contain" />}
          <Text style={{ color: '#fff' }}>누르면 닫혀요</Text>
        </Pressable>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  card: { width: '48.5%', gap: 4 },
  photo: { width: '100%', aspectRatio: 3 / 4, borderRadius: 16 },
  viewer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', alignItems: 'center', justifyContent: 'center', padding: 16, gap: 12 },
  full: { width: '100%', height: '90%' },
});
