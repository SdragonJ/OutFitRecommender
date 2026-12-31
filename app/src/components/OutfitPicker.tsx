import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { resolveImageUrl } from '../api/client';
import { useAuth } from '../auth';
import { useTheme } from '../theme';
import { CATEGORY_LABEL, Category, Clothes, isDress } from '../types';
import GarmentThumb from './GarmentThumb';
import PhotoWithBoxes from './PhotoWithBoxes';

/** 옷 카드에 필요한 값. 추천 결과의 옷에는 box 가 없어 옷장 목록에서 찾아 채운다. */
export type PickerClothes = { id: number; imageUrl: string | null; garmentSvg?: string | null; cutoutUrl?: string | null; box?: number[]; subType?: string | null };

interface Props {
  slots: Category[];
  worn: Partial<Record<Category, PickerClothes>>;
  /** 고를 수 있는 옷 (캐릭터에 맞는 것만 넘긴다) */
  closet: Clothes[];
  svgOf: (c: PickerClothes) => string | null | undefined;
  onPick: (c: Clothes) => void;
  onRemove: (slot: Category) => void;
  /** 옷 목록을 펼친 뒤에 부른다 (화면을 목록까지 내리는 용도) */
  onOpen?: () => void;
}

/** 아우터·상의·하의·신발 칸을 한 줄로 보여 주고, 칸을 누르면 같은 종류의 내 옷을 펼친다. */
export default function OutfitPicker({ slots, worn, closet, svgOf, onPick, onRemove, onOpen }: Props) {
  const { colors } = useTheme();
  const { serverUrl } = useAuth();
  const [picking, setPicking] = useState<Category | null>(null);
  const choices = closet.filter((c) => c.category === picking);
  // 원피스를 입으면 하의 칸을 없애고 원피스 칸이 그 자리까지 차지한다
  const dressed = isDress(worn.TOP);
  const shownSlots = dressed ? slots.filter((s) => s !== 'BOTTOM') : slots;

  // 목록이 실제로 배치된 뒤에 내린다. 사진이 늦게 뜨며 높이가 늘 수 있어 한 번 더 내린다.
  const showList = () => {
    setTimeout(() => onOpen?.(), 50);
    setTimeout(() => onOpen?.(), 400);
  };

  /** 옷 그림 + 오른쪽 아래에 실제 사진(옷 위치 표시). 옷장 카드와 같은 모양. */
  const card = (c: PickerClothes, category: Category) => (
    <View style={styles.card}>
      <GarmentThumb svg={svgOf(c)} category={category} dress={isDress(c)} cutout={resolveImageUrl(serverUrl, c.cutoutUrl)} />
      <View style={styles.origin}>
        <PhotoWithBoxes
          uri={resolveImageUrl(serverUrl, c.imageUrl)}
          marks={[{ box: c.box ?? closet.find((x) => x.id === c.id)?.box }]}
        />
      </View>
    </View>
  );

  return (
    <View style={{ gap: 12 }}>
      <View style={styles.row}>
        {shownSlots.map((slot) => {
          const c = worn[slot];
          const wide = slot === 'TOP' && dressed;
          const label = wide ? '원피스 (상의 + 하의)' : CATEGORY_LABEL[slot];
          return (
            <Pressable
              key={slot}
              onPress={() => setPicking(picking === slot ? null : slot)}
              style={[styles.item, wide && styles.wide, { backgroundColor: colors.surface, borderColor: picking === slot ? colors.primary : 'transparent' }]}
            >
              {c ? (
                <View style={wide ? styles.wideCard : styles.card}>{card(c, slot)}</View>
              ) : (
                <View style={styles.empty}>
                  <Text style={{ color: colors.subText, fontSize: 28 }}>+</Text>
                </View>
              )}
              <Text style={{ color: colors.subText, fontSize: 12 }}>{label}</Text>
              {c && (
                <Pressable
                  onPress={() => onRemove(slot)}
                  hitSlop={8}
                  accessibilityLabel={`${CATEGORY_LABEL[slot]} 벗기`}
                  style={[styles.remove, { backgroundColor: colors.bg, borderColor: colors.border }]}
                >
                  <Text style={{ color: colors.text, fontSize: 13, fontWeight: '800' }}>✕</Text>
                </Pressable>
              )}
            </Pressable>
          );
        })}
      </View>

      {picking && (
        // key: 칸을 바꿔 누를 때마다 다시 배치돼 화면이 또 내려간다
        <View key={picking} onLayout={showList}>
          {(choices.length === 0 ? (
              <Text style={{ color: colors.subText, textAlign: 'center' }}>
                이 캐릭터가 입을 수 있는 {CATEGORY_LABEL[picking]} 옷이 없어요.
              </Text>
            ) : (
              <ScrollView horizontal contentContainerStyle={{ gap: 8 }}>
                {choices.map((c) => (
                  <Pressable
                    key={c.id}
                    onPress={() => {
                      setPicking(null);
                      onPick(c);
                    }}
                    style={[styles.choice, { backgroundColor: colors.surface, borderColor: worn[picking]?.id === c.id ? colors.primary : 'transparent' }]}
                  >
                    {card(c, picking)}
                  </Pressable>
                ))}
              </ScrollView>
            ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  item: { flex: 1, maxWidth: 110, gap: 4, alignItems: 'center', padding: 6, borderRadius: 16, borderWidth: 2 },
  card: { width: '100%' },
  wide: { flex: 2, maxWidth: 228 },
  wideCard: { width: '60%' },
  origin: { position: 'absolute', right: 0, bottom: 0, width: '36%', borderWidth: 1.5, borderColor: '#FFFFFF', borderRadius: 12 },
  empty: { width: '100%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  remove: { position: 'absolute', top: 2, right: 2, width: 24, height: 24, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  choice: { width: 120, padding: 4, borderRadius: 18, borderWidth: 3 },
});
