import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Chip } from '../components/ui';
import { useTheme } from '../theme';

/** 설정: 화면 색(화이트·블랙) 또는 휴대폰 설정 따라가기. */
export default function SettingsScreen() {
  const { colors, mode, setMode } = useTheme();
  const label = [styles.label, { color: colors.text }];
  const row = [styles.row, { backgroundColor: colors.surface, borderColor: colors.border }];

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <View style={row}>
        <Text style={label}>색 설정</Text>
        <Chip label="화이트" dot="#FFFFFF" selected={mode === 'light'} onPress={() => setMode('light')} />
        <Chip label="블랙" dot="#222222" selected={mode === 'dark'} onPress={() => setMode('dark')} />
      </View>
      <View style={row}>
        <Text style={label}>기기 설정</Text>
        <Chip label="휴대폰 설정 따라가기" selected={mode === 'system'} onPress={() => setMode('system')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, borderWidth: 1.5, borderRadius: 16, padding: 14 },
  label: { flex: 1, fontSize: 16, fontWeight: '700' },
});
