import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api, resolveImageUrl } from '../api/client';
import { useAuth } from '../auth';
import { CharacterId, useCharacter } from '../character';
import CharacterPicker from '../components/CharacterPicker';
import HeartButton from '../components/HeartButton';
import LookIcon from '../components/LookIcon';
import LookOverlay, { lookOf } from '../components/LookOverlay';
import { Button } from '../components/ui';
import { LookImage } from '../components/LookImage';
import type { RootStackParamList } from '../navigation/types';
import { useTheme } from '../theme';
import type { Clothes, SavedOutfit } from '../types';

type Item = SavedOutfit & { character: CharacterId };

/** 옷 순서와 상관없이 같은 조합인지 비교하는 값 */
const comboKey = (ids: number[]) => [...ids].sort((a, b) => a - b).join(',');

const SEASON_LABEL: Record<string, string> = { spring: '봄', summer: '여름', fall: '가을', winter: '겨울' };

/** 코디 보관함: 만들어 둔 착용 이미지를 모아 본다. 새로 만들지 않아 비용이 들지 않는다. */
export default function SavedOutfitsScreen({ navigation, route }: NativeStackScreenProps<RootStackParamList, 'SavedOutfits'>) {
  const today = !!route.params?.today; // 오늘 새로 만든 조합만
  const { colors } = useTheme();
  const { serverUrl, token } = useAuth();
  const { character, setCharacterId } = useCharacter();
  const [list, setList] = useState<{ character: string; items: Item[]; error?: string }>();
  const [closet, setCloset] = useState<Clothes[]>([]);
  const [open, setOpen] = useState<Item>(); // 크게 보는 이미지
  const [picked, setPicked] = useState<string[]>(); // 값이 있으면 선택 삭제 중 (고른 이미지 주소)
  const [deleting, setDeleting] = useState(false);
  const [liked, setLiked] = useState<string[]>([]); // 하트 누른 조합. "캐릭터:옷id들"

  const edit = (clothes: Clothes) => {
    setOpen(undefined); // 크게 보기 창을 닫아야 수정 화면이 보인다
    navigation.navigate('ClothesEdit', { clothes });
  };

  const toggle = (url: string) =>
    setPicked((list) => (list!.includes(url) ? list!.filter((u) => u !== url) : [...list!, url]));

  const remove = () =>
    Alert.alert(`코디 ${picked!.length}개를 삭제할까요?`, '착용 이미지와 그 코디의 하트·메시지를 지워요. 옷은 남아요.', [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제',
        style: 'destructive',
        onPress: async () => {
          setDeleting(true);
          try {
            await api.deleteSaved(serverUrl, token!, picked!);
            setList((l) => l && { ...l, items: l.items.filter((o) => !picked!.includes(o.imageUrl)) });
            setPicked(undefined);
          } catch (e) {
            Alert.alert('삭제하지 못했어요', (e as Error).message);
          } finally {
            setDeleting(false);
          }
        },
      },
    ]);

  useFocusEffect(
    useCallback(() => {
      let stopped = false;
      const load = (id: CharacterId) =>
        api.savedOutfits(serverUrl, token!, id, today).then((items) => items.map((o) => ({ ...o, character: id })));
      const outfits = load(character); // 고른 캐릭터의 것만 보여 준다 (남녀가 섞이지 않게)
      // 이미지 목록은 옷 이름을 기다리지 않고 바로 보여 준다
      outfits
        .then((items) => {
          if (stopped) return;
          setList({ character, items });
          for (const o of items) Image.prefetch(resolveImageUrl(serverUrl, o.imageUrl)!).catch(() => {});
        })
        .catch((e: Error) => !stopped && setList({ character, items: [], error: e.message }));
      api
        .likes(serverUrl, token!, character)
        .then((likes) => !stopped && setLiked(likes.map((ids) => `${character}:${comboKey(ids)}`)))
        .catch(() => {});
      api
        .listClothes(serverUrl, token!)
        .then((clothes) => !stopped && setCloset(clothes))
        .catch(() => {});
      return () => {
        stopped = true;
      };
    }, [serverUrl, token, character, today]),
  );

  const ready = list?.character === character;
  const isLiked = (o: Item) => liked.includes(`${o.character}:${comboKey(o.clothesIds)}`);
  const setLike = (o: Item, on: boolean) => {
    const key = `${o.character}:${comboKey(o.clothesIds)}`;
    setLiked((keys) => (on ? [...keys, key] : keys.filter((k) => k !== key)));
  };
  const names = (ids: number[]) =>
    ids.map((id) => closet.find((c) => c.id === id)?.subType ?? '삭제한 옷').join(' · ');

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, gap: 12 }}>
      <CharacterPicker
        character={character}
        onChange={(id) => {
          setPicked(undefined);
          setCharacterId(id);
        }}
      />
      {ready && list.items.length > 0 &&
        (picked ? (
          <View style={styles.actions}>
            <View style={{ flex: 1 }}>
              <Button small title={`삭제 (${picked.length})`} onPress={remove} disabled={deleting || picked.length === 0} />
            </View>
            <View style={{ flex: 1 }}>
              <Button small secondary title="취소" onPress={() => setPicked(undefined)} disabled={deleting} />
            </View>
          </View>
        ) : (
          <Button small secondary title="선택 삭제" onPress={() => setPicked([])} />
        ))}
      {!ready ? (
        <ActivityIndicator color={colors.text} />
      ) : list.items.length === 0 ? (
        <Text style={{ color: colors.subText, textAlign: 'center' }}>
          {list.error ?? '아직 저장된 코디가 없어요. ‘코디 만들기’에서 코디를 만들면 여기에 모여요.'}
        </Text>
      ) : (
        <View style={styles.grid}>
          {list.items.map((o) => (
            <View key={o.imageUrl} style={styles.card}>
              <View>
                <Pressable onPress={() => (picked ? toggle(o.imageUrl) : setOpen(o))}>
                  <LookImage uri={resolveImageUrl(serverUrl, o.imageUrl)} style={styles.photo} />
                </Pressable>
                {picked ? (
                  <View pointerEvents="none" style={[styles.check, picked.includes(o.imageUrl) && { backgroundColor: colors.primary }]}>
                    <Text style={{ color: colors.onPrimary, fontWeight: '800' }}>{picked.includes(o.imageUrl) ? '✓' : ''}</Text>
                  </View>
                ) : (
                  <LookOverlay items={lookOf(o.clothesIds, closet)} onEdit={edit} />
                )}
                {!picked && isLiked(o) && (
                  <View pointerEvents="none" style={styles.liked} accessibilityLabel="좋아요한 코디">
                    <LookIcon name="heart" fill="#ff4d6d" />
                  </View>
                )}
              </View>
              <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700' }}>{o.createdAt}</Text>
              <Text style={{ color: colors.subText, fontSize: 12 }} numberOfLines={2}>
                {o.season ? `[${SEASON_LABEL[o.season]}] ` : ''}
                {names(o.clothesIds)}
              </Text>
            </View>
          ))}
        </View>
      )}
      <Modal visible={!!open} transparent animationType="fade" onRequestClose={() => setOpen(undefined)}>
        <Pressable style={styles.viewer} onPress={() => setOpen(undefined)} accessibilityLabel="닫기">
          {/* 메인 화면과 같은 3:4 틀 안에 옷 목록과 하트를 올린다 */}
          {open && (
            <View style={styles.full}>
              <LookImage uri={resolveImageUrl(serverUrl, open.imageUrl)} style={styles.fill} resizeMode="contain" />
              <LookOverlay items={lookOf(open.clothesIds, closet)} onEdit={edit} />
              <HeartButton clothesIds={open.clothesIds} character={open.character} onChange={(on) => setLike(open, on)} />
            </View>
          )}
          <Text style={{ color: '#fff' }}>누르면 닫혀요</Text>
        </Pressable>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: 8 },
  check: { position: 'absolute', top: 8, right: 8, width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: '#FFFFFF', backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' },
  liked: { position: 'absolute', top: 8, right: 8, width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(30,20,24,0.6)', borderWidth: 1, borderColor: '#FFFFFF' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  card: { width: '48.5%', gap: 4 },
  photo: { width: '100%', aspectRatio: 3 / 4, borderRadius: 16 },
  viewer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', alignItems: 'center', justifyContent: 'center', paddingVertical: 16, gap: 12 },
  full: { width: '100%', aspectRatio: 3 / 4 },
  fill: { width: '100%', height: '100%' },
});
