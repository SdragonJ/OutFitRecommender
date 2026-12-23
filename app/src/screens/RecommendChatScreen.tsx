import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api } from '../api/client';
import { useAuth } from '../auth';
import { Button, Chip } from '../components/ui';
import { characterImage, useCharacter } from '../character';
import { currentCoords } from '../location';
import type { RootStackParamList } from '../navigation/types';
import { useTheme } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'RecommendChat'>;

// 선택지는 임시 값 (FEATURE_SPEC §4 에서 상황별 formality 를 정할 때 함께 확정)
const PLACES = ['회사', '학교', '데이트', '약속', '운동'];
const MOODS = ['포멀', '캐주얼', '미니멀'];
const PLACE_ICON: Record<string, string> = { 회사: '🏢', 학교: '🎒', 데이트: '💗', 약속: '☕', 운동: '🏃' };

export default function RecommendChatScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const { serverUrl, token } = useAuth();
  const [place, setPlace] = useState<string>();
  const [mood, setMood] = useState<string>();
  const [loading, setLoading] = useState(false);
  const { character } = useCharacter();

  const ask = async () => {
    if (!place || !mood) return;
    setLoading(true);
    try {
      const coords = await currentCoords();
      const r = await api.recommend(serverUrl, token!, place, mood, coords);
      navigation.navigate('RecommendResult', {
        recommendationId: r.recommendationId,
        place,
        mood,
        coords,
        seen: [r.recommendationId],
      });
    } catch (e) {
      Alert.alert('추천을 만들지 못했어요', (e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const Question = ({ q, children }: { q: string; children: React.ReactNode }) => (
    <View style={{ marginBottom: 24 }}>
      <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700', marginBottom: 12 }}>{q}</Text>
      <View style={styles.chips}>{children}</View>
    </View>
  );

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16 }}>
      <View style={[styles.hero, { backgroundColor: colors.soft }]}>
        <Image source={{ uri: characterImage(serverUrl, character) }} style={{ width: 180, height: 240 }} resizeMode="contain" />
      </View>
      <Question q="오늘 어디 가세요?">
        {PLACES.map((p) => (
          <Chip key={p} label={`${PLACE_ICON[p]} ${p}`} selected={place === p} onPress={() => setPlace(p)} />
        ))}
      </Question>
      <Question q="어떤 분위기가 좋아요?">
        {MOODS.map((m) => (
          <Chip key={m} label={m} selected={mood === m} onPress={() => setMood(m)} />
        ))}
      </Question>
      <Text style={{ color: colors.subText, marginBottom: 16 }}>지금 위치의 날씨를 반영해요. 위치를 허용하지 않으면 서울 기준이에요.</Text>
      {loading ? (
        <ActivityIndicator color={colors.text} />
      ) : (
        <View style={{ gap: 8 }}>
          <Button title="코디 추천받기" onPress={ask} disabled={!place || !mood} />
          <Button title="내 취향 설정" secondary onPress={() => navigation.navigate('Preference')} />
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  hero: { alignItems: 'center', borderRadius: 24, marginBottom: 20 },
});
