import React, { useEffect, useRef, useState } from 'react';
import { Image, ImageProps, StyleSheet, View } from 'react-native';
import { CharacterId, hairImage, hairOf, useCharacter } from '../character';

// 머리를 묶은 바탕으로 만든 착용 이미지의 파일 이름: bun-캐릭터-계절-….jpg
const BUN = /^(.*)\/files\/bun-([AC])-(spring|summer|fall|winter)-[^/]*$/;

type Props = Omit<ImageProps, 'source' | 'onLoadEnd' | 'fadeDuration' | 'children'> & {
  uri: string | undefined;
  /** 사진 위에 올리는 것(옷 목록, 하트). 사진과 함께 바뀐다 */
  children?: React.ReactNode;
  /** children 이 쓰는 그림 주소. 이것까지 받은 뒤에 바꾼다 */
  preload?: string[];
};

/** 겹쳐 보여 줄 그림들 (아래부터). 머리를 묶은 바탕이면 지금 고른 머리를 위에 겹친다. */
function layersOf(uri: string | undefined): string[] {
  if (!uri) return [];
  const found = BUN.exec(uri);
  if (!found) return [uri];
  const [, serverUrl, id, season] = found;
  return [uri, hairImage(serverUrl, id as CharacterId, hairOf(id as CharacterId), season)];
}

/** 착용 이미지. 새 그림은 겹치는 것과 위에 올리는 것까지 다 받은 뒤 한 번에 바꾸고, 그때까지는 이전 그림을 둔다. */
export function LookImage({ uri, style, children, preload = [], ...props }: Props) {
  useCharacter(); // 머리 설정이 바뀌면 다시 그린다
  const next = layersOf(uri);
  const nextKey = next.join('|');
  const [shownKey, setShownKey] = useState('');
  const loaded = useRef(new Set<string>());

  // uri 가 없으면(아직 찾는 중) 이전 그림을 그대로 둔다
  const showIfReady = () => {
    if (nextKey && [...next, ...preload].every((src) => loaded.current.has(src))) setShownKey(nextKey);
  };
  const done = (src: string) => {
    loaded.current.add(src);
    showIfReady();
  };
  // 이미 받아 둔 그림으로 되돌아온 경우에는 다시 불러오지 않을 수 있다
  useEffect(showIfReady, [nextKey, preload.join('|')]);

  // 보이는 것과 받는 중인 것. 같은 key 를 유지해, 바꿀 때 다시 불러오지 않는다
  const frames = [...new Set([shownKey, nextKey])].filter(Boolean);
  // 이전 그림 위에는 그때 올려 둔 것을 그대로 둔다
  const held = useRef(new Map<string, React.ReactNode>());
  if (nextKey) held.current.set(nextKey, children);

  return (
    // 크기·모서리 스타일은 겉 상자에 주고, 그림들은 상자를 꽉 채워 같은 자리에 겹친다
    <View style={[style as object, styles.box]}>
      {frames.map((key) => (
        <View key={key} style={[StyleSheet.absoluteFill, key !== shownKey && styles.hidden]} pointerEvents={key === shownKey ? 'box-none' : 'none'}>
          {key.split('|').map((src) => (
            <Image
              key={src}
              {...props}
              source={{ uri: src }}
              style={styles.layer}
              fadeDuration={0}
              onLoadEnd={() => done(src)}
            />
          ))}
          {held.current.get(key)}
        </View>
      ))}
      {/* 위에 올릴 그림을 미리 받는다 (보이지 않음) */}
      {preload.map((src) => (
        <Image key={src} source={{ uri: src }} style={styles.preload} onLoadEnd={() => done(src)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { overflow: 'hidden' },
  hidden: { opacity: 0 },
  preload: { position: 'absolute', width: 1, height: 1, opacity: 0 },
  layer: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
});
