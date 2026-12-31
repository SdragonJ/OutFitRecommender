import React, { useState } from 'react';
import { Alert, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { api, resolveImageUrl } from '../api/client';
import { useAuth } from '../auth';
import { useTheme } from '../theme';
import {
  CATEGORY_LABEL, COLOR_LABEL, Category, Clothes, FORMALITY_LABEL, PATTERN_LABEL, SEASON_LABEL, TARGET_LABEL,
  WARMTH_LABEL, isDress,
} from '../types';
import PhotoWithBoxes from './PhotoWithBoxes';
import { Button } from './ui';

export type LookItem = {
  id: number;
  slot: Category;
  cutoutUrl?: string | null;
  garmentSvg?: string | null;
  imageUrl?: string | null;
  subType?: string | null;
};

const ORDER: Category[] = ['OUTER', 'TOP', 'BOTTOM', 'SHOES'];

/** 저장해 둔 조합(옷 id 목록)을 옷장에서 찾아 왼쪽 목록으로 만든다. 지운 옷은 빠진다. */
export const lookOf = (ids: number[], closet: Clothes[]): LookItem[] =>
  closet
    .filter((c) => ids.includes(c.id) && c.category)
    .map((c) => ({ ...c, slot: c.category! }))
    .sort((a, b) => ORDER.indexOf(a.slot) - ORDER.indexOf(b.slot));

/** 목록에 올릴 옷 사진 주소. 착용 이미지와 함께 바꾸려고 미리 받는다. */
export const lookUris = (serverUrl: string, items: LookItem[]): string[] =>
  items.flatMap((item) =>
    !item.cutoutUrl && item.garmentSvg ? [] : (resolveImageUrl(serverUrl, item.cutoutUrl ?? item.imageUrl) ?? []),
  );

// 옷 그림(SVG)에서 잘라 볼 영역. 옷 이미지가 아직 없는 옷에만 쓴다.
const VIEW_BOX: Record<Category, string> = {
  TOP: '130 290 340 320',
  OUTER: '130 290 340 320',
  BOTTOM: '120 515 360 420',
  SHOES: '190 820 220 220',
};
// 칸 높이 비율: 긴 옷일수록 크게, 신발은 작게
const SIZE: Record<Category, number> = { OUTER: 1.5, TOP: 1.1, BOTTOM: 1.1, SHOES: 0.6 };

function Picture({ item }: { item: LookItem }) {
  const { serverUrl } = useAuth();
  if (!item.cutoutUrl && item.garmentSvg) {
    const box = isDress(item) ? '110 290 380 580' : VIEW_BOX[item.slot];
    return <SvgXml xml={`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${item.garmentSvg}</svg>`} width="100%" height="100%" />;
  }
  return <Image source={{ uri: resolveImageUrl(serverUrl, item.cutoutUrl ?? item.imageUrl) }} style={styles.fill} resizeMode="contain" />;
}

/** 착용 이미지 왼쪽에 입은 옷을 늘어놓는다. 누르면 그 옷의 상세를 보여 준다. 착용 이미지 View 안에 넣는다. */
export default function LookOverlay({ items, onEdit }: { items: LookItem[]; onEdit?: (c: Clothes) => void }) {
  const { colors } = useTheme();
  const { serverUrl, token } = useAuth();
  const [picked, setPicked] = useState<LookItem>();
  const [detail, setDetail] = useState<Clothes>();

  const open = (item: LookItem) => {
    setPicked(item);
    setDetail(undefined);
    api
      .listClothes(serverUrl, token!)
      .then((list) => setDetail(list.find((c) => c.id === item.id)))
      .catch((e: Error) => Alert.alert('옷 정보를 불러오지 못했어요', e.message));
  };

  const rows: [string, string | undefined][] = detail
    ? [
        ['종류', detail.category && CATEGORY_LABEL[detail.category]],
        ['세부 종류', detail.subType],
        ['색', detail.color && (COLOR_LABEL[detail.color] ?? detail.color)],
        ['무늬', detail.pattern && PATTERN_LABEL[detail.pattern]],
        ['두께', detail.warmth ? WARMTH_LABEL[detail.warmth] : undefined],
        ['격식', detail.formality ? FORMALITY_LABEL[detail.formality] : undefined],
        ['계절', detail.season && SEASON_LABEL[detail.season]],
        ['착용 대상', detail.target && TARGET_LABEL[detail.target]],
      ]
    : [];

  return (
    <>
      <View style={styles.column} pointerEvents="box-none">
        {items.map((item) => (
          <Pressable
            key={item.slot}
            onPress={() => open(item)}
            accessibilityLabel={`${item.subType || CATEGORY_LABEL[item.slot]} 상세`}
            style={{ flex: SIZE[item.slot] }}
          >
            <Picture item={item} />
          </Pressable>
        ))}
      </View>

      <Modal visible={!!picked} transparent animationType="fade" onRequestClose={() => setPicked(undefined)}>
        {/* 다른 창 안에서 열려도 누름이 뒤로 전달되지 않게 여기서 받는다 */}
        <View style={styles.back} onStartShouldSetResponder={() => true}>
          {picked && (
            <View style={[styles.box, { backgroundColor: colors.surface }]}>
              <ScrollView contentContainerStyle={{ gap: 10 }}>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 16 }}>
                  {detail?.subType || picked.subType || CATEGORY_LABEL[picked.slot]}
                </Text>
                <View style={[styles.big, { backgroundColor: colors.soft }]}>
                  <Picture item={picked} />
                </View>
                {rows.map(([label, value]) =>
                  value ? (
                    <View key={label} style={styles.row}>
                      <Text style={{ color: colors.subText, width: 80 }}>{label}</Text>
                      <Text style={{ color: colors.text }}>{value}</Text>
                    </View>
                  ) : null,
                )}
                {detail && (
                  <>
                    <Text style={{ color: colors.subText }}>등록한 사진</Text>
                    <PhotoWithBoxes uri={resolveImageUrl(serverUrl, detail.imageUrl)} marks={[{ box: detail.box }]} />
                  </>
                )}
              </ScrollView>
              {onEdit && detail && (
                <Button
                  title="옷 수정"
                  onPress={() => {
                    setPicked(undefined);
                    onEdit(detail);
                  }}
                />
              )}
              <Button title="닫기" secondary onPress={() => setPicked(undefined)} />
            </View>
          )}
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  column: { position: 'absolute', left: '3%', top: '40%', bottom: '4%', width: '19%', gap: 4 },
  fill: { width: '100%', height: '100%' },
  back: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: 'rgba(0,0,0,0.7)' },
  box: { borderRadius: 20, padding: 16, gap: 12, maxHeight: '90%' },
  big: { width: '100%', height: 240, borderRadius: 16, padding: 8 },
  row: { flexDirection: 'row' },
});
