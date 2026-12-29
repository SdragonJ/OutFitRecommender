import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { api, resolveImageUrl } from '../api/client';
import { useAuth } from '../auth';
import { characterImage, useCharacter } from '../character';
import CharacterPicker from '../components/CharacterPicker';
import { Button } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { useTheme } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

/** 첫 화면: 가장 최근에 입혀 본 모습(없으면 기본 캐릭터)을 크게 보여 주고, 아래에 추천·선호 추천·입혀보기·옷장. */
export default function HomeScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const { serverUrl, token } = useAuth();
  const { character, setCharacterId } = useCharacter();
  const [latest, setLatest] = useState<{ character: string; url: string }>();
  const [stamp, setStamp] = useState(0); // 화면에 올 때마다 기본 그림을 다시 받는다

  useFocusEffect(
    useCallback(() => {
      let stopped = false;
      setStamp(Date.now());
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
      : `${characterImage(serverUrl, character)}&t=${stamp}`;

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <View style={styles.pick}>
        <CharacterPicker character={character} onChange={setCharacterId} />
      </View>
      <View style={[styles.stage, { backgroundColor: colors.soft }]}>
        <Image source={{ uri }} style={styles.photo} resizeMode="contain" />
      </View>
      <View style={{ gap: 8 }}>
        <View style={styles.buttons}>
          <View style={styles.cell}>
            <Button title="오늘의 코디 추천" onPress={() => navigation.navigate('RecommendChat')} />
          </View>
          <View style={styles.cell}>
            <Button title="선호 코디 추천" onPress={() => navigation.navigate('Favorite')} />
          </View>
        </View>
        <View style={styles.buttons}>
          <View style={styles.cell}>
            <Button title="입혀보기" secondary onPress={() => navigation.navigate('TryOn')} />
          </View>
          <View style={styles.cell}>
            <Button title="내 옷장(옷 등록)" secondary onPress={() => navigation.navigate('Closet')} />
          </View>
        </View>
        <View style={styles.buttons}>
          <View style={styles.cell}>
            <Button title="코디 보관함" secondary onPress={() => navigation.navigate('SavedOutfits')} />
          </View>
          <View style={styles.cell}>
            <Button title="오늘의 조합 기록" secondary onPress={() => navigation.navigate('SavedOutfits', { today: true })} />
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, gap: 12 },
  pick: { alignItems: 'flex-start' },
  buttons: { flexDirection: 'row', gap: 8 },
  cell: { flex: 1 },
  stage: { flex: 1, borderRadius: 24, overflow: 'hidden' },
  photo: { width: '100%', height: '100%' },
});
