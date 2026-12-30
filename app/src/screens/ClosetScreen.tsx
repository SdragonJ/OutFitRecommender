import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { api, resolveImageUrl } from '../api/client';
import { useAuth } from '../auth';
import { fits, useCharacter } from '../character';
import CharacterPicker from '../components/CharacterPicker';
import GarmentThumb from '../components/GarmentThumb';
import PhotoWithBoxes from '../components/PhotoWithBoxes';
import { Button, Chip } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { useTheme } from '../theme';
import { CATEGORY_LABEL, COLOR_HEX, Category, Clothes } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Closet'>;
type Filter = Category | 'ALL';

export default function ClosetScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const { serverUrl, token, nickname, signOut } = useAuth();
  const [filter, setFilter] = useState<Filter>('ALL');
  const [items, setItems] = useState<Clothes[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<number[] | null>(null); // null 이면 선택 모드 아님
  const [deleting, setDeleting] = useState(false);
  const [drawError, setDrawError] = useState<string>();
  const { character, setCharacterId } = useCharacter();
  // 고른 캐릭터의 옷과 공용 옷만 보여 준다
  const visible = items.filter((c) => fits(c.target, character));
  const tried = useRef(new Set<number>()); // 이번에 이미 그려 본 옷 (실패해도 반복해서 부르지 않는다)
  const drawing = useRef(false);

  // 그림이 없는 옷을 한 벌씩 그려 옷장을 그림으로 맞춘다.
  useEffect(() => {
    if (drawing.current) return;
    const next = items.find((c) => c.confirmed && !c.garmentSvg && !tried.current.has(c.id));
    if (!next) return;
    drawing.current = true;
    tried.current.add(next.id);
    (async () => {
      let svg: string | undefined;
      try {
        svg = (await api.drawGarment(serverUrl, token!, next.id)).garmentSvg;
        setDrawError(undefined);
      } catch (e) {
        setDrawError((e as Error).message);
      }
      drawing.current = false;
      // 목록을 새로 만들면 이 effect 가 다시 돌아 다음 옷을 그린다.
      setItems((list) => list.map((c) => (c.id === next.id && svg ? { ...c, garmentSvg: svg } : c)));
    })();
  }, [items, serverUrl, token]);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      setItems(await api.listClothes(serverUrl, token, filter === 'ALL' ? undefined : filter));
    } catch (e) {
      Alert.alert('옷장을 불러오지 못했어요', (e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [serverUrl, token, filter]);

  // 화면에 돌아올 때마다(옷 등록 후 등) 새로고침
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const onDelete = (c: Clothes) => {
    Alert.alert('삭제할까요?', '이 옷을 옷장에서 지워요.', [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.deleteClothes(serverUrl, token!, c.id);
            load();
          } catch (e) {
            Alert.alert('삭제 실패', (e as Error).message);
          }
        },
      },
    ]);
  };

  const toggle = (id: number) =>
    setSelected((ids) => (ids!.includes(id) ? ids!.filter((x) => x !== id) : [...ids!, id]));

  const deleteSelected = () => {
    const ids = selected ?? [];
    Alert.alert(`${ids.length}벌을 삭제할까요?`, '지운 옷은 되돌릴 수 없어요.', [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제',
        style: 'destructive',
        onPress: async () => {
          setDeleting(true);
          let failed = 0;
          for (const id of ids) await api.deleteClothes(serverUrl, token!, id).catch(() => failed++);
          setDeleting(false);
          setSelected(null);
          load();
          if (failed > 0) Alert.alert('삭제 실패', `${failed}벌을 지우지 못했어요.`);
        },
      },
    ]);
  };

  // 종류 탭을 바꾸면 안 보이는 옷이 지워지지 않게 선택을 푼다.
  const changeFilter = (f: Filter) => {
    setFilter(f);
    if (selected) setSelected([]);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <View style={styles.header}>
        <Text style={{ color: colors.text, fontSize: 22, fontWeight: '800' }}>
          {nickname}님의 옷장 <Text style={{ color: colors.subText, fontSize: 13, fontWeight: '400' }}>{visible.length}벌</Text>
        </Text>
        <Pressable onPress={signOut}>
          <Text style={{ color: colors.subText }}>로그아웃</Text>
        </Pressable>
      </View>

      <View style={{ marginBottom: 12 }}>
        <CharacterPicker
          character={character}
          onChange={(id) => {
            setCharacterId(id);
            if (selected) setSelected([]); // 안 보이게 된 옷이 지워지지 않게
          }}
        />
      </View>

      <View style={styles.chips}>
        <Chip label="전체" selected={filter === 'ALL'} onPress={() => changeFilter('ALL')} />
        {(Object.keys(CATEGORY_LABEL) as Category[]).map((c) => (
          <Chip key={c} label={CATEGORY_LABEL[c]} selected={filter === c} onPress={() => changeFilter(c)} />
        ))}
      </View>

      <View style={styles.tools}>
        {selected && (
          <Pressable
            hitSlop={8}
            onPress={() => setSelected(selected.length === visible.length ? [] : visible.map((c) => c.id))}
          >
            <Text style={{ color: colors.primary, fontWeight: '700' }}>
              {selected.length === visible.length ? '전체 해제' : '전체 선택'}
            </Text>
          </Pressable>
        )}
        <Pressable hitSlop={8} onPress={() => setSelected(selected ? null : [])} disabled={deleting}>
          <Text style={{ color: colors.primary, fontWeight: '700' }}>{selected ? '취소' : '선택 삭제'}</Text>
        </Pressable>
      </View>

      {drawError && (
        <Text style={{ color: colors.subText, fontSize: 12, marginBottom: 8 }}>
          그림을 못 만든 옷이 있어요: {drawError}
        </Text>
      )}

      {loading && <ActivityIndicator color={colors.text} style={{ marginVertical: 8 }} />}

      <FlatList
        data={visible}
        keyExtractor={(c) => String(c.id)}
        numColumns={2}
        columnWrapperStyle={{ gap: 12 }}
        contentContainerStyle={{ gap: 12, paddingBottom: 16 }}
        ListEmptyComponent={
          !loading ? (
            <Text style={{ color: colors.subText, textAlign: 'center', marginTop: 40 }}>
              아직 옷이 없어요. 아래에서 옷을 등록해 보세요.
            </Text>
          ) : undefined
        }
        renderItem={({ item }) => (
          <Pressable
            style={[
              styles.cell,
              { backgroundColor: colors.surface, borderColor: selected?.includes(item.id) ? colors.primary : 'transparent' },
            ]}
            onPress={() => (selected ? toggle(item.id) : navigation.navigate('ClothesEdit', { clothes: item }))}
            onLongPress={() => (selected ? toggle(item.id) : onDelete(item))}
          >
            <View>
              {/* 가운데는 항상 캐릭터용 옷 그림, 오른쪽 아래는 원본 사진에서의 위치 */}
              <GarmentThumb svg={item.garmentSvg} category={item.category} cutout={resolveImageUrl(serverUrl, item.cutoutUrl)} />
              {!item.garmentSvg && (
                <Text style={[styles.pending, { color: '#4a3238' }]}>그림 준비 중</Text>
              )}
              <View style={styles.origin}>
                <PhotoWithBoxes uri={resolveImageUrl(serverUrl, item.imageUrl)} marks={[{ box: item.box }]} />
              </View>
            </View>
            <View style={styles.name}>
              <Text style={{ color: item.confirmed ? colors.text : colors.danger, fontSize: 13 }}>
                {item.confirmed ? item.subType || (item.category ? CATEGORY_LABEL[item.category] : '옷') : '미확정'}
              </Text>
              {item.color && <View style={[styles.dot, { backgroundColor: COLOR_HEX[item.color] }]} />}
            </View>
          </Pressable>
        )}
      />
      <Text style={{ color: colors.subText, fontSize: 12, marginBottom: 8 }}>옷을 누르면 수정, 길게 누르면 삭제해요</Text>

      {selected ? (
        <Button
          title={deleting ? '지우는 중…' : `선택한 ${selected.length}벌 삭제`}
          onPress={deleteSelected}
          disabled={deleting || selected.length === 0}
        />
      ) : (
        <View style={{ gap: 8 }}>
          <Button title="옷 등록" onPress={() => navigation.navigate('ClothesAdd')} />
          <Button title="오늘의 코디 추천" secondary onPress={() => navigation.navigate('Today')} />
        </View>
      )}

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  cell: { flex: 1 / 2, gap: 6, padding: 6, borderRadius: 20, borderWidth: 3 },
  pending: { position: 'absolute', left: 8, top: 8, fontSize: 12 },
  origin: { position: 'absolute', right: 4, bottom: 4, width: '32%', borderWidth: 2, borderColor: '#FFFFFF', borderRadius: 14 },
  tools: { flexDirection: 'row', justifyContent: 'flex-end', gap: 16, marginBottom: 8 },
  name: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 2 },
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 1, borderColor: '#BBBBBB' },
});
