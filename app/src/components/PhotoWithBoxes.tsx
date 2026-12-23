import React, { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme';

const RED = '#e5243b';

/** 원본 사진 위에 옷 위치를 빨간 네모와 이름표로 표시한다. */
export default function PhotoWithBoxes({ uri, marks }: { uri: string | undefined; marks: { label?: string; box?: number[] }[] }) {
  const { colors } = useTheme();
  const [ratio, setRatio] = useState(1);
  const percent = (v: number) => `${v * 100}%` as const;

  return (
    <View style={{ width: '100%', aspectRatio: ratio, borderRadius: 12, overflow: 'hidden', backgroundColor: colors.card }}>
      <Image
        source={{ uri }}
        style={StyleSheet.absoluteFill}
        resizeMode="contain"
        onLoad={(e) => setRatio(e.nativeEvent.source.width / e.nativeEvent.source.height || 1)}
      />
      {marks.map(({ label, box }, i) =>
        box ? (
          <View
            key={i}
            style={[
              styles.box,
              !label && styles.thin,
              { left: percent(box[0]), top: percent(box[1]), width: percent(box[2] - box[0]), height: percent(box[3] - box[1]) },
            ]}
          >
            {label ? <Text style={styles.label}>{label}</Text> : null}
          </View>
        ) : null,
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { position: 'absolute', borderWidth: 3, borderColor: RED, borderRadius: 6 },
  thin: { borderWidth: 1.5, borderRadius: 3 },
  label: {
    alignSelf: 'flex-start',
    backgroundColor: RED,
    color: '#fff',
    fontWeight: '700',
    fontSize: 12,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
});
