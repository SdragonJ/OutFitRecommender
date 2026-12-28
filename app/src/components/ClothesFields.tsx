// 옷 정보 입력 항목. 옷 등록(확인) 화면과 수정 화면이 같이 쓴다.
import React from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useTheme } from '../theme';
import {
  CATEGORY_LABEL,
  COLOR_HEX,
  COLOR_LABEL,
  Category,
  FORMALITY_LABEL,
  PATTERN_LABEL,
  Pattern,
  SEASON_LABEL,
  Season,
  TARGET_LABEL,
  Target,
  WARMTH_LABEL,
} from '../types';
import { Chip } from './ui';

export interface ClothesValues {
  category?: Category;
  color?: string;
  season?: Season;
  subType?: string;
  pattern?: Pattern;
  warmth?: number;
  formality?: number;
  target?: Target;
}

export default function ClothesFields({ value, onChange }: { value: ClothesValues; onChange: (patch: ClothesValues) => void }) {
  const { colors } = useTheme();

  const section = (title: string, children: React.ReactNode) => (
    <View style={{ marginTop: 16 }}>
      <Text style={{ color: colors.subText, marginBottom: 8 }}>{title}</Text>
      <View style={styles.chips}>{children}</View>
    </View>
  );

  return (
    <View>
      {section(
        '종류 (필수)',
        (Object.keys(CATEGORY_LABEL) as Category[]).map((c) => (
          <Chip key={c} label={CATEGORY_LABEL[c]} selected={value.category === c} onPress={() => onChange({ category: c })} />
        )),
      )}
      {section(
        '착용 대상',
        (Object.keys(TARGET_LABEL) as Target[]).map((t) => (
          <Chip key={t} label={TARGET_LABEL[t]} selected={value.target === t} onPress={() => onChange({ target: t })} />
        )),
      )}
      {section(
        '색',
        Object.keys(COLOR_LABEL).map((k) => (
          <Chip key={k} label={COLOR_LABEL[k]} dot={COLOR_HEX[k]} selected={value.color === k} onPress={() => onChange({ color: k })} />
        )),
      )}
      <Text style={{ color: colors.subText, marginTop: 16, marginBottom: 8 }}>세부 종류</Text>
      <TextInput
        value={value.subType ?? ''}
        onChangeText={(subType) => onChange({ subType })}
        placeholder="예: 셔츠, 니트, 슬랙스"
        placeholderTextColor={colors.subText}
        maxLength={30}
        style={[styles.input, { color: colors.text, borderColor: colors.border }]}
      />
      {section(
        '무늬',
        (Object.keys(PATTERN_LABEL) as Pattern[]).map((k) => (
          <Chip key={k} label={PATTERN_LABEL[k]} selected={value.pattern === k} onPress={() => onChange({ pattern: k })} />
        )),
      )}
      {section(
        '두께',
        [1, 2, 3, 4, 5].map((n) => (
          <Chip key={n} label={WARMTH_LABEL[n]} selected={value.warmth === n} onPress={() => onChange({ warmth: n })} />
        )),
      )}
      {section(
        '격식',
        [1, 2, 3, 4, 5].map((n) => (
          <Chip key={n} label={FORMALITY_LABEL[n]} selected={value.formality === n} onPress={() => onChange({ formality: n })} />
        )),
      )}
      {section(
        '계절',
        (Object.keys(SEASON_LABEL) as Season[]).map((s) => (
          <Chip key={s} label={SEASON_LABEL[s]} selected={value.season === s} onPress={() => onChange({ season: s })} />
        )),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: { borderWidth: 1.5, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10 },
});
