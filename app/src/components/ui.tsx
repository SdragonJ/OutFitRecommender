import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ThemeMode, useTheme } from '../theme';

export function Button({
  title,
  onPress,
  disabled,
  secondary,
  small,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
  small?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.button,
        small && styles.small,
        secondary
          ? { borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface }
          : { backgroundColor: colors.primary },
        disabled && { opacity: 0.4 },
      ]}
    >
      <Text style={{ color: secondary ? colors.text : colors.onPrimary, fontWeight: '700', fontSize: small ? 14 : 16 }}>
        {title}
      </Text>
    </Pressable>
  );
}

/** 선택 버튼(칩). 선택되면 강조색으로 채워짐. */
export function Chip({
  label,
  selected,
  onPress,
  dot,
  fill,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
  /** 옷 색 고르기처럼 글자 앞에 실제 색을 보여 줄 때 */
  dot?: string;
  /** 한 줄에 같은 너비로 나눠 놓을 때 */
  fill?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        fill && styles.fill,
        selected
          ? { backgroundColor: colors.primary, borderColor: colors.primary }
          : { borderColor: colors.border, backgroundColor: colors.surface },
      ]}
    >
      {dot && <View style={[styles.dot, { backgroundColor: dot }]} />}
      <Text numberOfLines={fill ? 1 : undefined} style={{ fontSize: fill ? 13 : undefined, color: selected ? colors.onPrimary : colors.text, fontWeight: selected ? '700' : '400' }}>{label}</Text>
    </Pressable>
  );
}

const MODES: { mode: ThemeMode; label: string }[] = [
  { mode: 'system', label: '기기 설정' },
  { mode: 'light', label: '화이트' },
  { mode: 'dark', label: '블랙' },
];

/** 앱 색 테마 선택 (D7). */
export function ThemeSwitch() {
  const { mode, setMode } = useTheme();
  return (
    <View style={styles.row}>
      {MODES.map((m) => (
        <Chip key={m.mode} label={m.label} selected={mode === m.mode} onPress={() => setMode(m.mode)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  button: { paddingVertical: 14, borderRadius: 18, alignItems: 'center' },
  small: { paddingVertical: 9, borderRadius: 14 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, borderWidth: 1.5, flexDirection: 'row', alignItems: 'center', gap: 6 },
  fill: { flex: 1, justifyContent: 'center', paddingHorizontal: 2 },
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 1, borderColor: '#BBBBBB' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
