import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { api, resolveImageUrl } from '../api/client';
import { useAuth } from '../auth';
import { characterImage, CHARACTERS, useCharacter } from '../character';
import { Button, Chip } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { useTheme } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

/** 첫 화면: 가장 최근에 입혀 본 모습(없으면 기본 캐릭터)을 크게 보여 주고, 아래에 추천·등록·옷장. */
export default function HomeScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const { serverUrl, token } = useAuth();
  const { character, setCharacterId } = useCharacter();
  const [latest, setLatest] = useState<{ character: string; url: string }>();

  useFocusEffect(
    useCallback(() => {
      let stopped = false;
      api
        .homeImage(serverUrl, token!, character)
        .then(({ imageUrl }) => !stopped && setLatest({ character, url: imageUrl }))
        .catch(() => !stopped && setLatest(undefined));
      return () => {
        stopped = true;
      };
    }, [serverUrl, token, character]),
  );

  const uri =
    latest?.character === character && latest.url
      ? resolveImageUrl(serverUrl, latest.url)
      : characterImage(serverUrl, character);

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <View style={styles.pick}>
        {CHARACTERS.map((c) => (
          <Chip key={c.id} label={c.name} selected={c.id === character} onPress={() => setCharacterId(c.id)} />
        ))}
      </View>
      <View style={[styles.stage, { backgroundColor: colors.soft }]}>
        <Image source={{ uri }} style={styles.photo} resizeMode="contain" />
      </View>
      <View style={{ gap: 8 }}>
        <Button title="오늘의 코디 추천" onPress={() => navigation.navigate('RecommendChat')} />
        <Button title="입혀보기" secondary onPress={() => navigation.navigate('TryOn')} />
        <Button title="옷 등록" secondary onPress={() => navigation.navigate('ClothesAdd')} />
        <Button title="내 옷장" secondary onPress={() => navigation.navigate('Closet')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, gap: 12 },
  pick: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  stage: { flex: 1, borderRadius: 24, overflow: 'hidden' },
  photo: { width: '100%', height: '100%' },
});
