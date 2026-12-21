import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { api, resolveImageUrl } from '../api/client';
import { useAuth } from '../auth';
import { Button, Chip, ThemeSwitch } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { useTheme } from '../theme';
import { CATEGORY_LABEL, Category, Clothes } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Closet'>;
type Filter = Category | 'ALL';

export default function ClosetScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const { serverUrl, token, nickname, signOut } = useAuth();
  const [filter, setFilter] = useState<Filter>('ALL');
  const [items, setItems] = useState<Clothes[]>([]);
  const [loading, setLoading] = useState(false);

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

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <View style={styles.header}>
        <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700' }}>{nickname}님의 옷장</Text>
        <Pressable onPress={signOut}>
          <Text style={{ color: colors.subText }}>로그아웃</Text>
        </Pressable>
      </View>

      <View style={styles.chips}>
        <Chip label="전체" selected={filter === 'ALL'} onPress={() => setFilter('ALL')} />
        {(Object.keys(CATEGORY_LABEL) as Category[]).map((c) => (
          <Chip key={c} label={CATEGORY_LABEL[c]} selected={filter === c} onPress={() => setFilter(c)} />
        ))}
      </View>

      {loading && <ActivityIndicator color={colors.text} style={{ marginVertical: 8 }} />}

      <FlatList
        data={items}
        keyExtractor={(c) => String(c.id)}
        numColumns={3}
        columnWrapperStyle={{ gap: 8 }}
        contentContainerStyle={{ gap: 8, paddingBottom: 16 }}
        ListEmptyComponent={
          !loading ? (
            <Text style={{ color: colors.subText, textAlign: 'center', marginTop: 40 }}>
              아직 옷이 없어요. 아래에서 옷을 등록해 보세요.
            </Text>
          ) : undefined
        }
        renderItem={({ item }) => (
          <Pressable style={styles.cell} onLongPress={() => onDelete(item)}>
            <Image
              source={{ uri: resolveImageUrl(serverUrl, item.imageUrl) }}
              style={[styles.thumb, { backgroundColor: colors.card }]}
            />
            <Text style={{ color: item.confirmed ? colors.subText : colors.danger, fontSize: 12 }}>
              {item.category ? CATEGORY_LABEL[item.category] : '미확정'}
            </Text>
          </Pressable>
        )}
      />
      <Text style={{ color: colors.subText, fontSize: 12, marginBottom: 8 }}>옷을 길게 누르면 삭제해요</Text>

      <View style={{ gap: 8 }}>
        <Button title="옷 등록" onPress={() => navigation.navigate('ClothesAdd')} />
        <Button title="오늘의 코디 추천" secondary onPress={() => navigation.navigate('RecommendChat')} />
      </View>

      <View style={{ marginTop: 14 }}>
        <ThemeSwitch />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  cell: { flex: 1 / 3, gap: 4 },
  thumb: { width: '100%', aspectRatio: 1, borderRadius: 10 },
});
