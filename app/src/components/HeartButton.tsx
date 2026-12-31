import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { api } from '../api/client';
import { useAuth } from '../auth';
import type { CharacterId } from '../character';
import LookIcon from './LookIcon';
import MemoButton from './MemoButton';

/** 착용 이미지 오른쪽의 좋아요와 그 아래 메시지. 하트를 누르면 이 조합을 저장하거나 뺀다. */
export default function HeartButton({
  clothesIds,
  character,
  onChange,
}: {
  clothesIds: number[];
  character: CharacterId;
  /** 누른 결과를 화면에 바로 반영할 때 쓴다 */
  onChange?: (on: boolean) => void;
}) {
  const { serverUrl, token } = useAuth();
  const key = [...clothesIds].sort((a, b) => a - b).join(',');
  const id = `${character}:${key}`;
  const [liked, setLiked] = useState<{ id: string; on: boolean }>();
  const on = liked?.id === id && liked.on;

  useFocusEffect(
    useCallback(() => {
    let stopped = false;
    api
      .likes(serverUrl, token!, character)
      .then((list) => !stopped && setLiked({ id, on: list.some((ids) => ids.join(',') === key) }))
      .catch(() => {});
    return () => {
      stopped = true;
    };
    }, [id, serverUrl, token]),
  );

  const toggle = () => {
    setLiked({ id, on: !on });
    onChange?.(!on);
    api.setLike(serverUrl, token!, clothesIds, character, !on).catch((e: Error) => {
      setLiked({ id, on });
      onChange?.(on);
      Alert.alert('좋아요를 저장하지 못했어요', e.message);
    });
  };

  return (
    <View style={styles.column} pointerEvents="box-none">
      <Pressable onPress={toggle} hitSlop={8} accessibilityLabel={on ? '좋아요 취소' : '좋아요'} style={styles.heart}>
        <LookIcon name="heart" fill={on ? '#ff4d6d' : undefined} />
      </Pressable>
      <MemoButton clothesIds={clothesIds} character={character} />
    </View>
  );
}

const styles = StyleSheet.create({
  column: { position: 'absolute', top: '40%', right: 8, width: '40%', alignItems: 'flex-end', gap: 8 },
  heart: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(30,20,24,0.6)', borderWidth: 1, borderColor: '#FFFFFF' },
});
