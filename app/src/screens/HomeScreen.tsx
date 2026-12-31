import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { api, resolveImageUrl } from '../api/client';
import { useAuth } from '../auth';
import { CharacterId, characterImage, useCharacter } from '../character';
import CharacterPicker from '../components/CharacterPicker';
import HeartButton from '../components/HeartButton';
import LookOverlay, { LookItem, lookOf, lookUris } from '../components/LookOverlay';
import { Button } from '../components/ui';
import { LookImage } from '../components/LookImage';
import type { RootStackParamList } from '../navigation/types';
import { useTheme } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

/** 첫 화면: 가장 최근에 입혀 본 모습(없으면 기본 캐릭터)을 크게 보여 주고, 아래에 추천·코디 만들기·옷장·보관함. */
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

  // 보여 주는 착용 이미지가 어떤 옷 조합인지 찾아 하트를 붙인다
  const [dressed, setDressed] = useState<{ url: string; ids: number[]; look: LookItem[] }>();
  useEffect(() => {
    if (!latest?.url) return;
    let stopped = false;
    Promise.all([api.savedOutfits(serverUrl, token!, latest.character as CharacterId), api.listClothes(serverUrl, token!)])
      .then(([list, closet]) => {
        const found = list.find((o) => o.imageUrl === latest.url);
        if (!stopped && found) setDressed({ url: latest.url, ids: found.clothesIds, look: lookOf(found.clothesIds, closet) });
      })
      .catch(() => {});
    return () => {
      stopped = true;
    };
  }, [latest?.url, serverUrl, token]);

  // 그림을 넣을 자리의 크기. 3:4 보다 길면 꽉 채워 위아래 띠를 없앤다 (양옆만 조금 잘리고 머리·발은 남는다)
  const [area, setArea] = useState({ width: 0, height: 0 });
  const frame = { width: Math.min(area.width, (area.height * 3) / 4), height: area.height };
  if (area.height * 3 > area.width * 4) frame.width = area.width;

  const uri =
    latest?.character === character && latest.url
      ? resolveImageUrl(serverUrl, latest.url)
      : `${characterImage(serverUrl, character)}&t=${stamp}`;

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <View style={styles.pick}>
        <CharacterPicker character={character} onChange={setCharacterId} />
      </View>
      <View style={styles.area} onLayout={(e) => setArea(e.nativeEvent.layout)}>
        <View style={[styles.stage, frame, { backgroundColor: colors.soft }]}>
          <LookImage uri={uri} style={styles.photo} resizeMode="cover"
            preload={latest?.character === character && dressed?.url === latest.url ? lookUris(serverUrl, dressed.look) : []}
          >
            {latest?.character === character && dressed?.url === latest.url && (
              <>
                <LookOverlay items={dressed.look} />
                <HeartButton clothesIds={dressed.ids} character={character} />
              </>
            )}
          </LookImage>
        </View>
      </View>
      <View style={{ gap: 8 }}>
        <View style={styles.buttons}>
          <View style={styles.cell}>
            <Button small title="오늘의 코디 추천" onPress={() => navigation.navigate('Today')} />
          </View>
          <View style={styles.cell}>
            <Button small title="코디 만들기" onPress={() => navigation.navigate('TryOn')} />
          </View>
        </View>
        <View style={styles.buttons}>
          <View style={styles.cell}>
            <Button small title="내 옷장(옷 등록)" secondary onPress={() => navigation.navigate('Closet')} />
          </View>
          <View style={styles.cell}>
            <Button small title="코디 보관함" secondary onPress={() => navigation.navigate('SavedOutfits')} />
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
  area: { flex: 1, alignItems: 'center' },
  stage: { borderRadius: 24, overflow: 'hidden' },
  photo: { width: '100%', height: '100%' },
});
