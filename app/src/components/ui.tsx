import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ThemeMode, useTheme } from '../theme';

export function Button({
  title,
  onPress,
  disabled,
  secondary,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.button,
        secondary
          ? { borderWidth: 1, borderColor: colors.border }
          : { backgroundColor: colors.primary },
        disabled && { opacity: 0.4 },
      ]}
    >
      <Text style={{ color: secondary ? colors.text : colors.onPrimary, fontWeight: '600', fontSize: 16 }}>
        {title}
      </Text>
    </Pressable>
  );
}

/** 선택 버튼(칩). 선택되면 강조색으로 채워짐. */
export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        selected
          ? { backgroundColor: colors.primary, borderColor: colors.primary }
          : { borderColor: colors.border },
      ]}
    >
      <Text style={{ color: selected ? colors.onPrimary : colors.text }}>{label}</Text>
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
  button: { paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, borderWidth: 1 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
