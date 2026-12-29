import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CharacterId, CHARACTERS, STYLES } from '../character';
import { useTheme } from '../theme';

/** 캐릭터 고르기(왼쪽 정렬): [실사풍 | 2D풍] 묶음과 [남자 | 여자] 묶음을 나란히 둔다. */
export default function CharacterPicker({ character, onChange }: { character: CharacterId; onChange: (id: CharacterId) => void }) {
  const current = CHARACTERS.find((c) => c.id === character)!;
  const idOf = (style: string, gender: string) => CHARACTERS.find((c) => c.style === style && c.gender === gender)!.id;
  return (
    <View style={styles.row}>
      <Group
        items={STYLES.map((s) => ({ key: s.id, label: s.name, selected: s.id === current.style, onPress: () => onChange(idOf(s.id, current.gender)) }))}
      />
      <Group
        items={CHARACTERS.filter((c) => c.style === current.style).map((c) => ({
          key: c.id,
          label: c.name,
          selected: c.id === character,
          onPress: () => onChange(c.id),
        }))}
      />
    </View>
  );
}

/** 하나의 둥근 틀 안에서 둘 중 하나를 고르는 묶음. */
function Group({ items }: { items: { key: string; label: string; selected: boolean; onPress: () => void }[] }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {items.map((i) => (
        <Pressable
          key={i.key}
          onPress={i.onPress}
          accessibilityState={{ selected: i.selected }}
          style={[styles.item, i.selected && { backgroundColor: colors.primary }]}
        >
          <Text style={{ color: i.selected ? colors.onPrimary : colors.subText, fontWeight: '700', fontSize: 13 }}>{i.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, alignSelf: 'flex-start' },
  group: { flexDirection: 'row', borderWidth: 1.5, borderRadius: 999, padding: 3 },
  item: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 },
});
