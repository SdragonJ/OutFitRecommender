import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Chip } from '../components/ui';
import { DEFAULT_PREFS, loadPrefs, Prefs, savePrefs } from '../prefs';
import { useTheme } from '../theme';
import { COLOR_HEX, COLOR_LABEL } from '../types';

const PATTERNS: [Prefs['pattern'], string][] = [
  ['ANY', '상관없어요'],
  ['ONE', '무늬는 한 벌까지'],
  ['SOLID', '무지가 좋아요'],
];
const JEANS: [Prefs['jeans'], string][] = [
  ['MORE', '자주 입어요'],
  ['NORMAL', '보통'],
  ['LESS', '덜 입고 싶어요'],
];

/** 추천 선호 설정. 누르는 즉시 저장된다. */
export default function PreferenceScreen() {
  const { colors } = useTheme();
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);

  useEffect(() => {
    loadPrefs().then(setPrefs);
  }, []);

  const change = (patch: Partial<Prefs>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    savePrefs(next).catch(() => {});
  };

  const title = [styles.title, { color: colors.text }];
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16 }}>
      <Text style={title}>무늬</Text>
      <View style={styles.chips}>
        {PATTERNS.map(([k, label]) => (
          <Chip key={k} label={label} selected={prefs.pattern === k} onPress={() => change({ pattern: k })} />
        ))}
      </View>
      <Text style={title}>청바지</Text>
      <View style={styles.chips}>
        {JEANS.map(([k, label]) => (
          <Chip key={k} label={label} selected={prefs.jeans === k} onPress={() => change({ jeans: k })} />
        ))}
      </View>
      <Text style={title}>좋아하는 색 (여러 개)</Text>
      <View style={styles.chips}>
        {Object.keys(COLOR_LABEL).map((k) => {
          const on = prefs.colors.includes(k);
          return (
            <Chip
              key={k}
              label={COLOR_LABEL[k]}
              dot={COLOR_HEX[k]}
              selected={on}
              onPress={() => change({ colors: on ? prefs.colors.filter((c) => c !== k) : [...prefs.colors, k] })}
            />
          );
        })}
      </View>
      <Text style={{ color: colors.subText, marginTop: 24 }}>
        고르면 바로 저장되고 다음 추천부터 반영돼요. 색 조합과 날씨도 함께 보기 때문에 좋아하는 색이 항상 1순위는 아니에요.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 16, fontWeight: '700', marginTop: 20, marginBottom: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
