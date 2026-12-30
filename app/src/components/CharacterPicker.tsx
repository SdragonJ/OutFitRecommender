import React, { useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../auth';
import { CharacterId, characterImage, CHARACTERS, hairChoiceOf, HAIR_OPTIONS, hasHair, setHair, STYLES } from '../character';
import { useTheme } from '../theme';

/** 캐릭터 고르기(왼쪽 정렬): [실사 | 2D] 묶음과 [남자 | 여자] 묶음을 나란히 둔다. */
export default function CharacterPicker({ character, onChange }: { character: CharacterId; onChange: (id: CharacterId) => void }) {
  const { colors } = useTheme();
  const { serverUrl } = useAuth();
  const [setting, setSetting] = useState(false);
  const choice = hairChoiceOf(character);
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
      {hasHair(character) && (
        <Pressable onPress={() => setSetting(true)} style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.item, { color: colors.text, fontWeight: '700', fontSize: 13 }]}>캐릭터 설정</Text>
        </Pressable>
      )}
      <Modal visible={setting} transparent animationType="fade" onRequestClose={() => setSetting(false)}>
        <Pressable style={styles.shade} onPress={() => setSetting(false)} accessibilityLabel="닫기">
          <Pressable style={[styles.sheet, { backgroundColor: colors.bg }]}>
            <Image source={{ uri: characterImage(serverUrl, character) }} style={styles.preview} />
            {HAIR_OPTIONS.map((o) => (
              <View key={o.key} style={styles.option}>
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13, width: 80 }}>{o.name}</Text>
                <Group
                  items={o.items.map((i) => ({
                    key: i.id,
                    label: i.name,
                    selected: choice[o.key] === i.id,
                    onPress: () => setHair(character, { ...choice, [o.key]: i.id }),
                  }))}
                />
              </View>
            ))}
            <Text style={{ color: colors.subText, fontSize: 12 }}>이미 만든 코디는 만들 때의 모습 그대로 나와요.</Text>
            <Pressable onPress={() => setSetting(false)} style={[styles.close, { backgroundColor: colors.primary }]}>
              <Text style={{ color: colors.onPrimary, fontWeight: '800' }}>확인</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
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
  shade: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 20 },
  sheet: { borderRadius: 24, padding: 16, gap: 12 },
  preview: { width: '60%', aspectRatio: 3 / 4, borderRadius: 16, alignSelf: 'center' },
  option: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  close: { alignItems: 'center', paddingVertical: 12, borderRadius: 999 },
});
