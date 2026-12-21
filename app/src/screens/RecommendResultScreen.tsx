import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api, resolveImageUrl } from '../api/client';
import { useAuth } from '../auth';
import { Button } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { useTheme } from '../theme';
import { CATEGORY_LABEL, RecommendationResponse } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'RecommendResult'>;

export default function RecommendResultScreen({ navigation, route }: Props) {
  const { colors } = useTheme();
  const { serverUrl, token } = useAuth();
  const [data, setData] = useState<RecommendationResponse | null>(null);

  useEffect(() => {
    api
      .getRecommendation(serverUrl, token!, route.params.recommendationId)
      .then(setData)
      .catch((e: Error) => Alert.alert('결과를 불러오지 못했어요', e.message));
  }, [serverUrl, token, route.params.recommendationId]);

  if (!data) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <ActivityIndicator color={colors.text} />
      </View>
    );
  }

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, gap: 16 }}>
      {data.weather && (
        <Text style={{ color: colors.subText }}>
          현재 날씨: {data.weather.temp}℃ · {data.weather.desc}
        </Text>
      )}

      {data.sets.map((s) => (
        <View key={s.setNo} style={[styles.card, { backgroundColor: colors.card }]}>
          <Text style={{ color: colors.text, fontWeight: '700', marginBottom: 10 }}>코디 {s.setNo}</Text>
          <View style={styles.row}>
            {s.items.map((it) => (
              <View key={it.slot} style={styles.item}>
                <Image
                  source={{ uri: resolveImageUrl(serverUrl, it.clothes.imageUrl) }}
                  style={[styles.thumb, { backgroundColor: colors.bg }]}
                />
                <Text style={{ color: colors.subText, fontSize: 12 }}>{CATEGORY_LABEL[it.slot]}</Text>
              </View>
            ))}
          </View>
        </View>
      ))}

      <Button title="다시 추천받기" secondary onPress={() => navigation.goBack()} />
      <Button title="옷장으로" onPress={() => navigation.popTo('Closet')} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: 14, padding: 12 },
  row: { flexDirection: 'row', gap: 8 },
  item: { flex: 1, gap: 4, alignItems: 'center' },
  thumb: { width: '100%', aspectRatio: 1, borderRadius: 10 },
});
